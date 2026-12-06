import { createClient } from "@/lib/supabase/server";

export interface JudgeAssignedTeamItem {
  team_id: string;
  team_name: string;
  team_code: string | null;
  team_status: string;
  project_title: string | null;
  event_id: string;
  event_name: string;
  event_status: string;
  assigned_at: string;
  is_evaluated: boolean;
  score_innovation: number | null;
  score_execution: number | null;
  score_presentation: number | null;
  score_impact: number | null;
  total_score: number | null;
  comments: string | null;
  submitted_at: string | null;
}

/**
 * Loads ONLY teams assigned to the currently authenticated judge via
 * get_judge_assigned_teams() and enriches project_title/code under
 * teams_select_judge RLS.
 */
export async function fetchJudgeAssignedTeams(): Promise<
  JudgeAssignedTeamItem[]
> {
  const supabase = await createClient();
  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "get_judge_assigned_teams"
  );

  if (rpcError) {
    throw new Error(rpcError.message);
  }

  const rows = rpcRows ?? [];
  if (rows.length === 0) {
    return [];
  }

  const teamIds = Array.from(new Set(rows.map((r) => r.team_id)));
  const { data: teamMetaRows, error: teamMetaError } = await supabase
    .from("teams")
    .select("id, code, project_title")
    .in("id", teamIds);

  if (teamMetaError) {
    throw new Error(teamMetaError.message);
  }

  const metaById = new Map(
    (teamMetaRows ?? []).map((t) => [
      t.id,
      { code: t.code, project_title: t.project_title },
    ])
  );

  return rows.map((row) => {
    const meta = metaById.get(row.team_id);
    return {
      team_id: row.team_id,
      team_name: row.team_name,
      team_code: meta?.code ?? null,
      team_status: row.team_status,
      project_title: meta?.project_title ?? null,
      event_id: row.event_id,
      event_name: row.event_name,
      event_status: row.event_status,
      assigned_at: row.assigned_at,
      is_evaluated: row.is_evaluated,
      score_innovation: row.score_innovation,
      score_execution: row.score_execution,
      score_presentation: row.score_presentation,
      score_impact: row.score_impact,
      total_score: row.total_score,
      comments: row.comments,
      submitted_at: row.submitted_at,
    };
  });
}
