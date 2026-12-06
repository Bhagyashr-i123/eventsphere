"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type TeamRow = Database["public"]["Tables"]["teams"]["Row"];
type TeamStatus = TeamRow["status"];
type ParticipantRow = Database["public"]["Tables"]["participants"]["Row"];

export type TeamActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string };

const MAX_PARTICIPANTS_PER_TEAM = 4;

const TEAM_STATUS_VALUES = [
  "registered",
  "submitted",
  "evaluated",
  "disqualified",
] as const satisfies readonly TeamStatus[];

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(500, "Submission URL must be 500 characters or fewer.")
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Submission URL must be a valid http:// or https:// URL.");

const teamPayloadSchema = z.object({
  event_id: z.string().uuid("Please select a valid event."),
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(120, "Team name must be 120 characters or fewer."),
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine(
      (val) => /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(val),
      "Team code must be 2–32 characters using only letters, numbers, hyphens, or underscores."
    ),
  leader_name: z
    .string()
    .trim()
    .min(2, "Team leader name must be at least 2 characters.")
    .max(120, "Team leader name must be 120 characters or fewer."),
  project_title: z
    .string()
    .trim()
    .max(200, "Project title must be 200 characters or fewer.")
    .optional()
    .default(""),
  project_description: z
    .string()
    .trim()
    .max(3000, "Project description must be 3000 characters or fewer.")
    .optional()
    .default(""),
  submission_url: optionalHttpUrlSchema.optional().default(""),
  status: z.enum(TEAM_STATUS_VALUES).optional().default("registered"),
});

const updateTeamSchema = teamPayloadSchema.safeExtend({
  id: z.string().uuid("Invalid team identifier."),
});

const participantPayloadSchema = z.object({
  team_id: z.string().uuid("Invalid team identifier."),
  name: z
    .string()
    .trim()
    .min(2, "Participant name must be at least 2 characters.")
    .max(120, "Participant name must be 120 characters or fewer."),
  usn: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine(
      (val) => val.length >= 2 && val.length <= 40,
      "USN / College ID must be between 2 and 40 characters."
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(160, "Email must be 160 characters or fewer."),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => /^[+\d()\-\s]{7,20}$/.test(val),
      "Phone number must be 7–20 digits/characters."
    ),
  department: z
    .string()
    .trim()
    .min(2, "Department must be at least 2 characters.")
    .max(100, "Department must be 100 characters or fewer."),
  role_in_team: z
    .string()
    .trim()
    .min(2, "Role in team must be at least 2 characters.")
    .max(60, "Role in team must be 60 characters or fewer."),
});

const updateParticipantSchema = participantPayloadSchema.safeExtend({
  id: z.string().uuid("Invalid participant identifier."),
});

const uuidSchema = z.string().uuid("Invalid identifier.");

function formatTeamError(error: { code?: string; message?: string }): string {
  const msg = error.message ?? "Database error.";
  const lower = msg.toLowerCase();
  if (error.code === "23505" || lower.includes("duplicate") || lower.includes("unique")) {
    return "A team with this unique team code already exists. Please use a different code.";
  }
  return msg;
}

function formatParticipantError(error: { code?: string; message?: string }): string {
  const msg = error.message ?? "Database error.";
  const lower = msg.toLowerCase();
  if (
    error.code === "PGRST204" ||
    (lower.includes("column") &&
      (lower.includes("usn") || lower.includes("phone") || lower.includes("department")))
  ) {
    return "Participant profile columns (`usn`, `phone`, `department`) are missing in Supabase. Apply migration `20261204_event_venue_participants_limit.sql` and retry.";
  }
  if (
    error.code === "23514" ||
    lower.includes("more than 4 participants")
  ) {
    return `A team can have at most ${MAX_PARTICIPANTS_PER_TEAM} participants.`;
  }
  return msg;
}

export type CreateTeamInput = z.input<typeof teamPayloadSchema>;
export type UpdateTeamInput = z.input<typeof updateTeamSchema>;
export type AddParticipantInput = z.input<typeof participantPayloadSchema>;
export type UpdateParticipantInput = z.input<typeof updateParticipantSchema>;

export async function createTeamAction(
  input: CreateTeamInput
): Promise<TeamActionResult<TeamRow>> {
  try {
    await requireRole("super_admin");
    const parsed = teamPayloadSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid team details.",
      };
    }

    const {
      event_id,
      name,
      code,
      leader_name,
      project_title,
      project_description,
      submission_url,
      status,
    } = parsed.data;

    const supabase = await createClient();

    const { data: eventRow, error: eventError } = await supabase
      .from("events")
      .select("id")
      .eq("id", event_id)
      .maybeSingle();

    if (eventError || !eventRow) {
      return {
        ok: false,
        error: "Selected event does not exist.",
      };
    }

    const { data, error } = await supabase
      .from("teams")
      .insert({
        event_id,
        name,
        code,
        leader_name,
        project_title: project_title || null,
        project_description: project_description || null,
        submission_url: submission_url || null,
        status,
      })
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatTeamError(error ?? { message: "Failed to create team." }),
      };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin/events");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Team "${data.name}" (${data.code}) created.`,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create team.",
    };
  }
}

export async function updateTeamAction(
  input: UpdateTeamInput
): Promise<TeamActionResult<TeamRow>> {
  try {
    await requireRole("super_admin");
    const parsed = updateTeamSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid team details.",
      };
    }

    const {
      id,
      event_id,
      name,
      code,
      leader_name,
      project_title,
      project_description,
      submission_url,
      status,
    } = parsed.data;

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("teams")
      .update({
        event_id,
        name,
        code,
        leader_name,
        project_title: project_title || null,
        project_description: project_description || null,
        submission_url: submission_url || null,
        status,
      })
      .eq("id", id)
      .eq("is_deleted", false)
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatTeamError(error ?? { message: "Team not found." }),
      };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin/events");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Team "${data.name}" updated.`,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update team.",
    };
  }
}

export async function deleteOrArchiveTeamAction(
  teamId: string
): Promise<TeamActionResult> {
  try {
    await requireRole("super_admin");
    const parsedId = uuidSchema.safeParse(teamId);
    if (!parsedId.success) {
      return { ok: false, error: "Invalid team identifier." };
    }

    const supabase = await createClient();

    // Check if the team already has evaluations, assignments, results, or feedback; preserve history via soft-delete.
    const [evalRes, assignRes, resultRes, feedbackRes] = await Promise.all([
      supabase
        .from("evaluations")
        .select("id", { count: "exact", head: true })
        .eq("team_id", parsedId.data),
      supabase
        .from("judge_assignments")
        .select("judge_id", { count: "exact", head: true })
        .eq("team_id", parsedId.data),
      supabase
        .from("results")
        .select("id", { count: "exact", head: true })
        .eq("team_id", parsedId.data),
      supabase
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("team_id", parsedId.data),
    ]);

    const precheckError =
      evalRes.error ?? assignRes.error ?? resultRes.error ?? feedbackRes.error;
    if (
      precheckError ||
      evalRes.count === null ||
      assignRes.count === null ||
      resultRes.count === null ||
      feedbackRes.count === null
    ) {
      return {
        ok: false,
        error:
          precheckError?.message ??
          "Could not verify existing judging or feedback records for this team.",
      };
    }

    if (
      evalRes.count > 0 ||
      assignRes.count > 0 ||
      resultRes.count > 0 ||
      feedbackRes.count > 0
    ) {
      const { error: archiveError } = await supabase
        .from("teams")
        .update({ is_deleted: true })
        .eq("id", parsedId.data);

      if (archiveError) {
        return { ok: false, error: archiveError.message };
      }

      revalidatePath("/admin/teams");
      revalidatePath("/admin/events");
      revalidatePath("/admin");

      return {
        ok: true,
        message:
          "Team archived (hidden from active rosters while preserving historical judging records).",
      };
    }

    const { error: deleteError } = await supabase
      .from("teams")
      .delete()
      .eq("id", parsedId.data);

    if (deleteError) {
      // Fallback to soft-delete if trg_guard_team_delete blocks physical delete
      const { error: fallbackError } = await supabase
        .from("teams")
        .update({ is_deleted: true })
        .eq("id", parsedId.data);

      if (fallbackError) {
        return { ok: false, error: deleteError.message };
      }

      revalidatePath("/admin/teams");
      revalidatePath("/admin/events");
      revalidatePath("/admin");

      return {
        ok: true,
        message:
          "Team archived (historical records prevented hard deletion).",
      };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin/events");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Team deleted.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete team.",
    };
  }
}

export async function addParticipantAction(
  input: AddParticipantInput
): Promise<TeamActionResult<ParticipantRow>> {
  try {
    await requireRole("super_admin");
    const parsed = participantPayloadSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid participant details.",
      };
    }

    const { team_id, name, usn, email, phone, department, role_in_team } =
      parsed.data;

    const supabase = await createClient();

    const { data: teamRow, error: teamError } = await supabase
      .from("teams")
      .select("id, is_deleted")
      .eq("id", team_id)
      .maybeSingle();

    if (teamError || !teamRow || teamRow.is_deleted) {
      return {
        ok: false,
        error: "Active team not found.",
      };
    }

    const { count, error: countError } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true })
      .eq("team_id", team_id);

    if (countError) {
      return { ok: false, error: countError.message };
    }

    if ((count ?? 0) >= MAX_PARTICIPANTS_PER_TEAM) {
      return {
        ok: false,
        error: `This team already has the maximum of ${MAX_PARTICIPANTS_PER_TEAM} participants.`,
      };
    }

    const { data, error } = await supabase
      .from("participants")
      .insert({
        team_id,
        name,
        usn,
        email,
        phone,
        department,
        role_in_team,
      })
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatParticipantError(
          error ?? { message: "Failed to add participant." }
        ),
      };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Added ${data.name} to the team.`,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to add participant.",
    };
  }
}

export async function updateParticipantAction(
  input: UpdateParticipantInput
): Promise<TeamActionResult<ParticipantRow>> {
  try {
    await requireRole("super_admin");
    const parsed = updateParticipantSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid participant details.",
      };
    }

    const { id, team_id, name, usn, email, phone, department, role_in_team } =
      parsed.data;

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("participants")
      .update({
        name,
        usn,
        email,
        phone,
        department,
        role_in_team,
      })
      .eq("id", id)
      .eq("team_id", team_id)
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatParticipantError(
          error ?? { message: "Participant not found." }
        ),
      };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Updated participant ${data.name}.`,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to update participant.",
    };
  }
}

export async function removeParticipantAction(
  participantId: string,
  teamId: string
): Promise<TeamActionResult> {
  try {
    await requireRole("super_admin");
    const parsedParticipantId = uuidSchema.safeParse(participantId);
    const parsedTeamId = uuidSchema.safeParse(teamId);

    if (!parsedParticipantId.success || !parsedTeamId.success) {
      return { ok: false, error: "Invalid participant or team identifier." };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("participants")
      .delete()
      .eq("id", parsedParticipantId.data)
      .eq("team_id", parsedTeamId.data);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Participant removed from team.",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to remove participant.",
    };
  }
}
