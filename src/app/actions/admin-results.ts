"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ResultsActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

const optionalUuidSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || z.string().uuid().safeParse(val).success,
    "Invalid team identifier."
  );

const saveEventWinnersSchema = z.object({
  event_id: z.string().uuid("Please select a valid event."),
  first_team_id: z.string().uuid("Please select a 1st place winner."),
  second_team_id: optionalUuidSchema.optional().default(""),
  third_team_id: optionalUuidSchema.optional().default(""),
});

const eventIdSchema = z.string().uuid("Invalid event identifier.");

export type SaveEventWinnersInput = z.input<typeof saveEventWinnersSchema>;

async function writeWinnerAuditLog(params: {
  userId: string;
  action: "winners_recorded" | "winners_updated" | "winners_cleared";
  eventId: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
}) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  try {
    const supabaseAdmin = createAdminClient();
    const { error } = await supabaseAdmin.from("audit_logs").insert({
      user_id: params.userId,
      action: params.action,
      entity: "results",
      entity_id: params.entityId,
      event_id: params.eventId,
      metadata: params.metadata as never,
    });

    if (error) {
      console.error("[admin-results] audit_logs insert failed:", error);
    }
  } catch (err) {
    console.error("[admin-results] audit_logs error:", err);
  }
}

export async function saveEventWinnersAction(
  input: SaveEventWinnersInput
): Promise<ResultsActionResult> {
  try {
    const profile = await requireRole("super_admin");
    const parsed = saveEventWinnersSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid winner selection.",
      };
    }

    const { event_id, first_team_id, second_team_id, third_team_id } =
      parsed.data;

    const podiumSelections: Array<{ rank: 1 | 2 | 3; team_id: string }> = [
      { rank: 1, team_id: first_team_id },
    ];
    if (second_team_id) {
      podiumSelections.push({ rank: 2, team_id: second_team_id });
    }
    if (third_team_id) {
      podiumSelections.push({ rank: 3, team_id: third_team_id });
    }

    const uniqueTeamIds = new Set(podiumSelections.map((p) => p.team_id));
    if (uniqueTeamIds.size !== podiumSelections.length) {
      return {
        ok: false,
        error:
          "Each winner rank (1st, 2nd, 3rd) must select a different team.",
      };
    }

    const supabase = await createClient();
    const selectedTeamIds = Array.from(uniqueTeamIds);

    const [eventRes, teamsRes, evalsRes, previousResultsRes] = await Promise.all([
      supabase
        .from("events")
        .select("id, name")
        .eq("id", event_id)
        .maybeSingle(),
      supabase
        .from("teams")
        .select("id, event_id, name, code, status, is_deleted")
        .in("id", selectedTeamIds),
      supabase
        .from("effective_evaluations")
        .select("team_id, total_score")
        .eq("event_id", event_id)
        .in("team_id", selectedTeamIds),
      supabase
        .from("results")
        .select("id, team_id, rank, average_score")
        .eq("event_id", event_id)
        .in("rank", [1, 2, 3]),
    ]);

    if (eventRes.error || !eventRes.data) {
      return {
        ok: false,
        error: eventRes.error?.message ?? "Selected event was not found.",
      };
    }
    if (teamsRes.error) {
      return { ok: false, error: teamsRes.error.message };
    }
    if (evalsRes.error) {
      return { ok: false, error: evalsRes.error.message };
    }
    if (previousResultsRes.error) {
      return { ok: false, error: previousResultsRes.error.message };
    }

    const teamMap = new Map((teamsRes.data ?? []).map((t) => [t.id, t]));
    for (const sel of podiumSelections) {
      const team = teamMap.get(sel.team_id);
      if (!team || team.is_deleted) {
        return {
          ok: false,
          error: "One of the selected teams does not exist or is archived.",
        };
      }
      if (team.event_id !== event_id) {
        return {
          ok: false,
          error: `Team "${team.name}" does not belong to the selected event.`,
        };
      }
      if (team.status === "disqualified") {
        return {
          ok: false,
          error: `Disqualified team "${team.name}" cannot be recorded as a winner.`,
        };
      }
    }

    const scoreTotals = new Map<string, { sum: number; count: number }>();
    for (const ev of evalsRes.data ?? []) {
      const cur = scoreTotals.get(ev.team_id) ?? { sum: 0, count: 0 };
      cur.sum += Number(ev.total_score);
      cur.count += 1;
      scoreTotals.set(ev.team_id, cur);
    }

    const upsertRows = podiumSelections.map((sel) => {
      const agg = scoreTotals.get(sel.team_id);
      const average_score =
        agg && agg.count > 0
          ? Math.round((agg.sum / agg.count) * 100) / 100
          : null;
      return {
        event_id,
        team_id: sel.team_id,
        rank: sel.rank,
        average_score,
        // Strictly internal: never mark results published
        status: "draft" as const,
        published_by: null,
        published_at: null,
      };
    });

    const previousRows = previousResultsRes.data ?? [];
    const staleIds = previousRows
      .filter((row) => !uniqueTeamIds.has(row.team_id))
      .map((row) => row.id);

    if (staleIds.length > 0) {
      const { error: deleteStaleError } = await supabase
        .from("results")
        .delete()
        .in("id", staleIds);

      if (deleteStaleError) {
        return { ok: false, error: deleteStaleError.message };
      }
    }

    const { data: savedRows, error: upsertError } = await supabase
      .from("results")
      .upsert(upsertRows, { onConflict: "event_id,team_id" })
      .select("id, team_id, rank, average_score");

    if (upsertError || !savedRows) {
      return {
        ok: false,
        error: upsertError?.message ?? "Failed to save winner selections.",
      };
    }

    const firstSaved = savedRows.find((r) => r.rank === 1);
    await writeWinnerAuditLog({
      userId: profile.userId,
      action: previousRows.length > 0 ? "winners_updated" : "winners_recorded",
      eventId: event_id,
      entityId: firstSaved?.id ?? null,
      metadata: {
        previous_winners: previousRows.map((r) => ({
          team_id: r.team_id,
          rank: r.rank,
          average_score: r.average_score,
        })),
        new_winners: savedRows.map((r) => ({
          team_id: r.team_id,
          rank: r.rank,
          average_score: r.average_score,
        })),
      },
    });

    revalidatePath("/admin/results");
    revalidatePath("/admin/evaluations");
    revalidatePath("/admin/audit");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Saved ${podiumSelections.length} internal winner ${
        podiumSelections.length === 1 ? "selection" : "selections"
      } for "${eventRes.data.name}".`,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to save event winners.",
    };
  }
}

export async function clearEventWinnersAction(
  eventId: string
): Promise<ResultsActionResult> {
  try {
    const profile = await requireRole("super_admin");
    const parsedId = eventIdSchema.safeParse(eventId);
    if (!parsedId.success) {
      return { ok: false, error: "Invalid event identifier." };
    }

    const supabase = await createClient();
    const { data: existingRows, error: existingError } = await supabase
      .from("results")
      .select("id, team_id, rank, average_score")
      .eq("event_id", parsedId.data)
      .in("rank", [1, 2, 3]);

    if (existingError) {
      return { ok: false, error: existingError.message };
    }

    if (!existingRows || existingRows.length === 0) {
      return {
        ok: false,
        error: "No recorded winners found to clear for this event.",
      };
    }

    const { error: deleteError } = await supabase
      .from("results")
      .delete()
      .in(
        "id",
        existingRows.map((r) => r.id)
      );

    if (deleteError) {
      return { ok: false, error: deleteError.message };
    }

    await writeWinnerAuditLog({
      userId: profile.userId,
      action: "winners_cleared",
      eventId: parsedId.data,
      entityId: null,
      metadata: {
        cleared_winners: existingRows.map((r) => ({
          team_id: r.team_id,
          rank: r.rank,
          average_score: r.average_score,
        })),
      },
    });

    revalidatePath("/admin/results");
    revalidatePath("/admin/audit");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Cleared recorded podium winners for this event.",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to clear event winners.",
    };
  }
}
