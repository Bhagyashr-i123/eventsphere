"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type JudgeAssignmentRow = Database["public"]["Tables"]["judge_assignments"]["Row"];

export type JudgeActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string };

export interface CreatedJudgeSummary {
  id: string;
  full_name: string | null;
  email: string;
  role: "judge";
}

const createJudgeAccountSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Judge full name must be at least 2 characters.")
      .max(120, "Judge full name must be 120 characters or fewer."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Please enter a valid email address.")
      .max(160, "Email address must be 160 characters or fewer."),
    password: z
      .string()
      .min(8, "Temporary password must be at least 8 characters.")
      .max(72, "Temporary password must be 72 characters or fewer.")
      .refine(
        (val) => /[A-Za-z]/.test(val) && /\d/.test(val),
        "Temporary password must include at least one letter and one number."
      ),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Temporary password and confirmation do not match.",
    path: ["confirm_password"],
  });

const assignJudgeSchema = z.object({
  judge_id: z.string().uuid("Please select a valid judge."),
  team_id: z.string().uuid("Please select a valid team."),
  event_id: z.string().uuid("Please select a valid event."),
});

const unassignJudgeSchema = z.object({
  judge_id: z.string().uuid("Invalid judge identifier."),
  team_id: z.string().uuid("Invalid team identifier."),
});

export type CreateJudgeAccountInput = z.input<typeof createJudgeAccountSchema>;
export type AssignJudgeInput = z.input<typeof assignJudgeSchema>;
export type UnassignJudgeInput = z.input<typeof unassignJudgeSchema>;

function logAndFormatJudgeDbError(
  context: string,
  error: {
    code?: string;
    message?: string;
    details?: string | null;
    hint?: string | null;
  } | null,
  fallbackMessage: string
): string {
  if (!error) return fallbackMessage;
  console.error(`[admin-judges] ${context}:`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  const msg = (error.message ?? "").toLowerCase();
  if (
    error.code === "23505" ||
    msg.includes("duplicate") ||
    msg.includes("unique")
  ) {
    return "A conflicting record already exists.";
  }
  if (error.code === "23503") {
    return "The selected judge, team, or event could not be found.";
  }
  if (error.code === "42501") {
    return "You do not have permission to perform this action.";
  }
  return fallbackMessage;
}

function formatCreateJudgeAuthError(message: string, code?: string): string {
  const lower = message.toLowerCase();
  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    lower.includes("already been registered") ||
    lower.includes("already exists") ||
    lower.includes("duplicate")
  ) {
    return "An account with this email address already exists.";
  }
  if (lower.includes("password")) {
    return "Temporary password does not satisfy authentication password requirements.";
  }
  if (lower.includes("invalid") && lower.includes("email")) {
    return "Please enter a valid email address.";
  }
  return "Unable to create authentication user for this judge.";
}

export async function createJudgeAccountAction(
  input: CreateJudgeAccountInput
): Promise<JudgeActionResult<CreatedJudgeSummary>> {
  await requireRole("super_admin");
  let createdAuthUserId: string | null = null;

  try {
    const parsed = createJudgeAccountSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid judge account details.",
      };
    }

    const { full_name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const supabase = await createClient();

    // Fast duplicate check against existing profiles before creating an auth account
    const { data: existingProfile, error: existingProfileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingProfileError) {
      console.error("[admin-judges] duplicate email check failed:", {
        code: existingProfileError.code,
        message: existingProfileError.message,
      });
      return {
        ok: false,
        error: "Unable to verify existing accounts before creation.",
      };
    }

    if (existingProfile) {
      return {
        ok: false,
        error: "An account with this email address already exists.",
      };
    }

    const supabaseAdmin = createAdminClient();

    // Create user via Supabase Auth Admin API (public signup remains disabled).
    // Note: handle_new_user() trigger fires AFTER INSERT on auth.users and inserts
    // a public.profiles row with hardcoded role = 'team_leader'.
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
        },
      });

    if (authError || !authData.user) {
      console.error("[admin-judges] auth user creation failed:", {
        code: authError?.code,
        status: authError?.status,
        message: authError?.message,
      });
      return {
        ok: false,
        error: formatCreateJudgeAuthError(
          authError?.message ?? "",
          authError?.code
        ),
      };
    }

    createdAuthUserId = authData.user.id;
    const canonicalEmail = (authData.user.email ?? normalizedEmail)
      .trim()
      .toLowerCase();

    // Verify whether handle_new_user() already created the profile row so we
    // never create duplicate rows or hit primary-key conflicts.
    const { data: triggerProfile, error: lookupError } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("id", createdAuthUserId)
      .maybeSingle();

    if (lookupError) {
      console.error("[admin-judges] trigger profile lookup failed:", {
        code: lookupError.code,
        message: lookupError.message,
      });
      await rollbackNewAuthUser(supabaseAdmin, createdAuthUserId);
      return {
        ok: false,
        error:
          "Failed to verify profile record after creating auth user; the partial account was rolled back.",
      };
    }

    const profileMutation = triggerProfile
      ? await supabaseAdmin
          .from("profiles")
          .update({
            email: canonicalEmail,
            full_name,
            role: "judge",
          })
          .eq("id", createdAuthUserId)
          .select("id, full_name, email, role")
          .single()
      : await supabaseAdmin
          .from("profiles")
          .upsert(
            {
              id: createdAuthUserId,
              email: canonicalEmail,
              full_name,
              role: "judge",
            },
            { onConflict: "id" }
          )
          .select("id, full_name, email, role")
          .single();

    if (
      profileMutation.error ||
      !profileMutation.data ||
      profileMutation.data.role !== "judge"
    ) {
      if (profileMutation.error) {
        console.error("[admin-judges] judge profile configuration failed:", {
          code: profileMutation.error.code,
          message: profileMutation.error.message,
        });
      }
      const rollbackOk = await rollbackNewAuthUser(
        supabaseAdmin,
        createdAuthUserId
      );
      return {
        ok: false,
        error: rollbackOk
          ? "Failed to configure the judge profile after auth creation, so the partial auth user was removed. No account was saved."
          : "Failed to configure the judge profile after auth creation, and automatic rollback failed. Remove the incomplete auth user in Supabase before retrying.",
      };
    }

    revalidatePath("/admin/judges");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Judge account created for ${
        profileMutation.data.full_name || profileMutation.data.email
      }.`,
      data: {
        id: profileMutation.data.id,
        full_name: profileMutation.data.full_name,
        email: profileMutation.data.email,
        role: "judge",
      },
    };
  } catch (err) {
    console.error("[admin-judges] createJudgeAccountAction unexpected error:", err);
    if (createdAuthUserId) {
      try {
        const supabaseAdmin = createAdminClient();
        await rollbackNewAuthUser(supabaseAdmin, createdAuthUserId);
      } catch (rollbackErr) {
        console.error("[admin-judges] rollbackNewAuthUser failed:", rollbackErr);
      }
    }
    return {
      ok: false,
      error: "Failed to create judge account.",
    };
  }
}

async function rollbackNewAuthUser(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  userId: string
): Promise<boolean> {
  try {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    return !error;
  } catch {
    return false;
  }
}

export async function assignJudgeToTeamAction(
  input: AssignJudgeInput
): Promise<JudgeActionResult<JudgeAssignmentRow>> {
  await requireRole("super_admin");

  try {
    const parsed = assignJudgeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid assignment details.",
      };
    }

    const { judge_id, team_id, event_id } = parsed.data;
    const supabase = await createClient();

    const [{ data: judgeRow, error: judgeError }, { data: teamRow, error: teamError }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, role")
          .eq("id", judge_id)
          .maybeSingle(),
        supabase
          .from("teams")
          .select("id, name, code, event_id, status, is_deleted")
          .eq("id", team_id)
          .maybeSingle(),
      ]);

    if (judgeError) {
      return {
        ok: false,
        error: logAndFormatJudgeDbError(
          "assignJudgeToTeamAction judge lookup failed",
          judgeError,
          "Failed to load selected judge."
        ),
      };
    }
    if (!judgeRow || judgeRow.role !== "judge") {
      return {
        ok: false,
        error: "Selected user is not a registered judge.",
      };
    }

    if (teamError) {
      return {
        ok: false,
        error: logAndFormatJudgeDbError(
          "assignJudgeToTeamAction team lookup failed",
          teamError,
          "Failed to load selected team."
        ),
      };
    }
    if (!teamRow || teamRow.is_deleted) {
      return {
        ok: false,
        error: "Selected team does not exist or has been archived.",
      };
    }
    if (teamRow.status === "disqualified") {
      return {
        ok: false,
        error: "Disqualified teams cannot be assigned to judges.",
      };
    }
    if (teamRow.event_id !== event_id) {
      return {
        ok: false,
        error: "Selected team does not belong to the chosen event.",
      };
    }

    const { data: existingAssignment, error: existingError } = await supabase
      .from("judge_assignments")
      .select("judge_id, team_id")
      .eq("judge_id", judge_id)
      .eq("team_id", team_id)
      .maybeSingle();

    if (existingError) {
      return {
        ok: false,
        error: logAndFormatJudgeDbError(
          "assignJudgeToTeamAction existing assignment check failed",
          existingError,
          "Failed to check existing judge assignments."
        ),
      };
    }
    if (existingAssignment) {
      return {
        ok: false,
        error: "This judge is already assigned to the selected team.",
      };
    }

    const { data, error } = await supabase
      .from("judge_assignments")
      .insert({
        judge_id,
        team_id,
        event_id,
      })
      .select("*")
      .single();

    if (error || !data) {
      const msg = error?.message ?? "";
      if (
        error?.code === "23505" ||
        msg.toLowerCase().includes("duplicate") ||
        msg.toLowerCase().includes("unique")
      ) {
        console.error("[assignJudgeToTeamAction] duplicate assignment:", {
          code: error?.code,
          message: error?.message,
        });
        return {
          ok: false,
          error: "This judge is already assigned to the selected team.",
        };
      }
      return {
        ok: false,
        error: logAndFormatJudgeDbError(
          "assignJudgeToTeamAction insert failed",
          error,
          "Failed to create judge assignment in database."
        ),
      };
    }

    revalidatePath("/admin/judges");
    revalidatePath("/admin");

    const judgeLabel = judgeRow.full_name || judgeRow.email;
    return {
      ok: true,
      message: `Assigned ${judgeLabel} to ${teamRow.name} (${teamRow.code}).`,
      data,
    };
  } catch (err) {
    console.error("[admin-judges] assignJudgeToTeamAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to assign judge.",
    };
  }
}

export async function removeJudgeAssignmentAction(
  input: UnassignJudgeInput
): Promise<JudgeActionResult> {
  await requireRole("super_admin");

  try {
    const parsed = unassignJudgeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid assignment identifier.",
      };
    }

    const { judge_id, team_id } = parsed.data;
    const supabase = await createClient();

    const { count: evalCount, error: evalCheckError } = await supabase
      .from("evaluations")
      .select("id", { count: "exact", head: true })
      .eq("judge_id", judge_id)
      .eq("team_id", team_id);

    if (evalCheckError || evalCount === null) {
      if (evalCheckError) {
        console.error("[admin-judges] removeJudgeAssignmentAction precheck failed:", {
          code: evalCheckError.code,
          message: evalCheckError.message,
        });
      }
      return {
        ok: false,
        error: "Could not verify evaluation status before unassigning.",
      };
    }

    if (evalCount > 0) {
      return {
        ok: false,
        error:
          "Cannot unassign this judge because an evaluation has already been submitted for this team.",
      };
    }

    const { error } = await supabase
      .from("judge_assignments")
      .delete()
      .eq("judge_id", judge_id)
      .eq("team_id", team_id);

    if (error) {
      return {
        ok: false,
        error: logAndFormatJudgeDbError(
          "removeJudgeAssignmentAction delete failed",
          error,
          "Failed to remove judge assignment."
        ),
      };
    }

    revalidatePath("/admin/judges");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Judge assignment removed.",
    };
  } catch (err) {
    console.error("[admin-judges] removeJudgeAssignmentAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to remove assignment.",
    };
  }
}
