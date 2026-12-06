"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

export type JudgeActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string };

export interface JudgeTeamParticipant {
  name: string;
  role_in_team: string | null;
}

export interface LookedUpAssignedTeam {
  team_id: string;
  event_id: string;
  event_name: string;
  event_status: string;
  team_name: string;
  team_code: string;
  team_status: string;
  leader_name: string | null;
  project_title: string | null;
  project_description: string | null;
  submission_url: string | null;
  participants: JudgeTeamParticipant[];
  already_evaluated: boolean;
  can_evaluate: boolean;
}

export interface SubmittedEvaluationSummary {
  evaluation_id: string;
  team_id: string;
  event_id: string;
  total_score: number;
  submitted_at: string;
}

const lookupCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => val.length >= 2 && val.length <= 32, {
      message: "Enter a valid team code (2–32 characters).",
    }),
});

const NUMERIC_SCORE_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function normalizeScoreInput(val: unknown): unknown {
  if (typeof val === "number") {
    return val;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed === "" || !NUMERIC_SCORE_PATTERN.test(trimmed)) {
      return undefined;
    }
    return Number(trimmed);
  }
  return undefined;
}

const scoreSchema = z.preprocess(
  normalizeScoreInput,
  z
    .number({ message: "Score must be a valid number." })
    .refine((val) => Number.isFinite(val), "Score must be a valid number.")
    .min(0, "Each criterion score must be at least 0.")
    .max(25, "Each criterion score cannot exceed 25.")
    .refine(
      (val) => Number(val.toFixed(2)) === val,
      "Scores can have at most 2 decimal places."
    )
);

const submitEvaluationSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => val.length >= 2 && val.length <= 32, {
      message: "Team code is required.",
    }),
  score_innovation: scoreSchema,
  score_execution: scoreSchema,
  score_presentation: scoreSchema,
  score_impact: scoreSchema,
  comments: z
    .string()
    .trim()
    .max(2000, "Feedback comments must be 2000 characters or fewer.")
    .optional()
    .default(""),
});

function parseParticipantsJson(raw: unknown): JudgeTeamParticipant[] {
  if (!Array.isArray(raw)) return [];
  const parsed: JudgeTeamParticipant[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "name" in item &&
      typeof item.name === "string"
    ) {
      const roleVal =
        "role_in_team" in item && typeof item.role_in_team === "string"
          ? item.role_in_team
          : null;
      parsed.push({ name: item.name, role_in_team: roleVal });
    }
  }
  return parsed;
}

function normalizeLookupError(message?: string): string {
  const lower = (message ?? "").toLowerCase();
  if (lower.includes("forbidden") || lower.includes("judge access")) {
    return "Judge access is required.";
  }
  if (lower.includes("team code is required")) {
    return "Please enter a team code.";
  }
  // Never reveal whether an unassigned team code exists
  return "Team not found or is not assigned to you.";
}

function normalizeSubmitEvaluationError(
  error: {
    code?: string;
    message?: string;
    details?: string | null;
    hint?: string | null;
  } | null
): string {
  if (error) {
    console.error("[judge] submitAssignedEvaluationAction RPC failed:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
  }

  const lower = (error?.message ?? "").toLowerCase();
  if (lower.includes("authentication required")) {
    return "Authentication is required.";
  }
  if (lower.includes("forbidden") || lower.includes("only judges")) {
    return "Judge access is required.";
  }
  if (lower.includes("team code is required")) {
    return "Team code is required.";
  }
  if (lower.includes("score must be between 0 and 25")) {
    return "Each criterion score must be between 0 and 25.";
  }
  if (lower.includes("team not found or not assigned to you")) {
    return "Team not found or is not assigned to you.";
  }
  if (lower.includes("disqualified")) {
    return "Disqualified teams cannot be evaluated.";
  }
  if (lower.includes("judging is not currently open")) {
    return "Judging is not currently open for this event.";
  }
  if (lower.includes("already submitted") || error?.code === "23505") {
    return "You have already submitted an evaluation for this team.";
  }
  return "Failed to submit evaluation. Please try again.";
}

export async function lookupAssignedTeamAction(
  codeInput: string
): Promise<JudgeActionResult<LookedUpAssignedTeam>> {
  await requireRole("judge");

  try {
    const parsed = lookupCodeSchema.safeParse({ code: codeInput });
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Enter a valid team code.",
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("lookup_assigned_team_by_code", {
      p_code: parsed.data.code,
    });

    if (error) {
      console.error("[judge] lookupAssignedTeamAction RPC failed:", {
        code: error.code,
        message: error.message,
      });
      return {
        ok: false,
        error: normalizeLookupError(error.message),
      };
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return {
        ok: false,
        error: "Team not found or is not assigned to you.",
      };
    }

    return {
      ok: true,
      message: `Loaded assigned team ${row.team_name} (${row.team_code}).`,
      data: {
        team_id: row.team_id,
        event_id: row.event_id,
        event_name: row.event_name,
        event_status: row.event_status,
        team_name: row.team_name,
        team_code: row.team_code,
        team_status: row.team_status,
        leader_name: row.leader_name,
        project_title: row.project_title,
        project_description: row.project_description,
        submission_url: row.submission_url,
        participants: parseParticipantsJson(row.participants),
        already_evaluated: row.already_evaluated,
        can_evaluate: row.can_evaluate,
      },
    };
  } catch (err) {
    console.error("[judge] lookupAssignedTeamAction unexpected error:", err);
    return {
      ok: false,
      error: "Unable to retrieve team details.",
    };
  }
}

export type SubmitAssignedEvaluationInput = z.input<typeof submitEvaluationSchema>;

export async function submitAssignedEvaluationAction(
  input: SubmitAssignedEvaluationInput
): Promise<JudgeActionResult<SubmittedEvaluationSummary>> {
  await requireRole("judge");

  try {
    const parsed = submitEvaluationSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Invalid evaluation submission.",
      };
    }

    const {
      code,
      score_innovation,
      score_execution,
      score_presentation,
      score_impact,
      comments,
    } = parsed.data;

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("submit_assigned_evaluation", {
      p_code: code,
      p_score_innovation: score_innovation,
      p_score_execution: score_execution,
      p_score_presentation: score_presentation,
      p_score_impact: score_impact,
      p_comments: comments || null,
    });

    if (error) {
      return {
        ok: false,
        error: normalizeSubmitEvaluationError(error),
      };
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return {
        ok: false,
        error: "Evaluation could not be confirmed by the database.",
      };
    }

    revalidatePath("/judge");
    revalidatePath("/judge/teams");
    revalidatePath("/judge/evaluations");
    revalidatePath("/judge/history");
    revalidatePath("/admin");
    revalidatePath("/admin/evaluations");
    revalidatePath("/admin/judges");

    return {
      ok: true,
      message: `Evaluation submitted (Total score: ${row.total_score}/100).`,
      data: row,
    };
  } catch (err) {
    console.error("[judge] submitAssignedEvaluationAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to submit evaluation.",
    };
  }
}
