import { createClient } from "@/lib/supabase/server";

export interface AdminEventOption {
  id: string;
  name: string;
  status: "upcoming" | "active" | "judging" | "completed";
  start_date: string | null;
}

export interface EvaluationCorrectionEntry {
  id: string;
  correctedByName: string;
  correctionReason: string;
  oldTotalScore: number;
  newTotalScore: number;
  correctedAt: string;
}

export interface AdminEvaluationDetail {
  evaluationId: string;
  teamId: string;
  eventId: string;
  judgeId: string;
  judgeName: string;
  judgeEmail: string;
  scoreInnovation: number;
  scoreExecution: number;
  scorePresentation: number;
  scoreImpact: number;
  totalScore: number;
  comments: string | null;
  origComments: string | null;
  submittedAt: string;
  isCorrected: boolean;
  correctionReason: string | null;
  correctedAt: string | null;
  origTotalScore: number;
  correctionHistory: EvaluationCorrectionEntry[];
}

export type TeamEvalStatus = "evaluated" | "partial" | "pending" | "unassigned";

export interface AdminTeamEvaluationSummary {
  teamId: string;
  teamName: string;
  teamCode: string;
  teamStatus: string;
  leaderName: string | null;
  projectTitle: string | null;
  submissionUrl: string | null;
  eventId: string;
  eventName: string;
  eventStatus: string;
  assignedJudgeCount: number;
  evaluationCount: number;
  pendingJudgeCount: number;
  evaluationStatus: TeamEvalStatus;
  avgInnovation: number | null;
  avgExecution: number | null;
  avgPresentation: number | null;
  avgImpact: number | null;
  averageTotalScore: number | null;
  evaluations: AdminEvaluationDetail[];
}

export interface AdminRecordedResultRow {
  id: string;
  eventId: string;
  eventName: string;
  teamId: string;
  teamName: string;
  teamCode: string;
  projectTitle: string | null;
  rank: number | null;
  averageScore: number | null;
  createdAt: string;
}

export interface AdminEvaluationsAndResultsData {
  events: AdminEventOption[];
  teamSummaries: AdminTeamEvaluationSummary[];
  allEvaluations: AdminEvaluationDetail[];
  recordedResults: AdminRecordedResultRow[];
  totalAssignedSlots: number;
  completedAssignedSlots: number;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeComment(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Loads aggregated effective evaluations, correction histories, judge assignments,
 * active teams, events, and recorded internal results for Super Admin views.
 */
export async function fetchAdminEvaluationsAndResults(): Promise<AdminEvaluationsAndResultsData> {
  const supabase = await createClient();

  const [
    eventsRes,
    teamsRes,
    profilesRes,
    assignmentsRes,
    effectiveEvalsRes,
    rawEvaluationsRes,
    correctionsRes,
    resultsRes,
  ] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, status, start_date")
      .order("created_at", { ascending: false }),
    supabase
      .from("teams")
      .select(
        "id, event_id, name, code, status, leader_name, project_title, submission_url"
      )
      .eq("is_deleted", false)
      .order("name", { ascending: true }),
    supabase.from("profiles").select("id, full_name, email"),
    supabase.from("judge_assignments").select("judge_id, team_id, event_id"),
    supabase
      .from("effective_evaluations")
      .select(
        "evaluation_id, judge_id, team_id, event_id, submitted_at, orig_total_score, orig_comments, score_innovation, score_execution, score_presentation, score_impact, total_score, comments, correction_reason, corrected_at, is_corrected"
      )
      .order("submitted_at", { ascending: false }),
    supabase
      .from("evaluations")
      .select(
        "id, judge_id, team_id, event_id, score_innovation, score_execution, score_presentation, score_impact, total_score, comments, submitted_at"
      )
      .order("submitted_at", { ascending: false }),
    supabase
      .from("evaluation_corrections")
      .select(
        "id, evaluation_id, corrected_by, correction_reason, old_score_innovation, old_score_execution, old_score_presentation, old_score_impact, new_score_innovation, new_score_execution, new_score_presentation, new_score_impact, corrected_at"
      )
      .order("corrected_at", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("results")
      .select("id, event_id, team_id, rank, average_score, created_at")
      .order("rank", { ascending: true, nullsFirst: false }),
  ]);

  if (eventsRes.error) throw new Error(eventsRes.error.message);
  if (teamsRes.error) throw new Error(teamsRes.error.message);
  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (assignmentsRes.error) throw new Error(assignmentsRes.error.message);
  if (effectiveEvalsRes.error) throw new Error(effectiveEvalsRes.error.message);
  if (rawEvaluationsRes.error) throw new Error(rawEvaluationsRes.error.message);
  if (correctionsRes.error) throw new Error(correctionsRes.error.message);
  if (resultsRes.error) throw new Error(resultsRes.error.message);

  const events: AdminEventOption[] = eventsRes.data ?? [];
  const teams = teamsRes.data ?? [];
  const profiles = profilesRes.data ?? [];
  const assignments = assignmentsRes.data ?? [];
  const effectiveEvals = effectiveEvalsRes.data ?? [];
  const rawEvaluations = rawEvaluationsRes.data ?? [];
  const corrections = correctionsRes.data ?? [];
  const results = resultsRes.data ?? [];

  const rawEvalById = new Map(rawEvaluations.map((row) => [row.id, row]));

  const eventMap = new Map(events.map((e) => [e.id, e]));
  const profileMap = new Map(
    profiles.map((p) => [
      p.id,
      { name: p.full_name || p.email, email: p.email },
    ])
  );
  const teamInfoMap = new Map(
    teams.map((t) => [
      t.id,
      { name: t.name, code: t.code, projectTitle: t.project_title },
    ])
  );

  // Build correction history per evaluation
  const correctionsByEvalId = new Map<string, EvaluationCorrectionEntry[]>();
  for (const c of corrections) {
    const corrector = profileMap.get(c.corrected_by);
    const entry: EvaluationCorrectionEntry = {
      id: c.id,
      correctedByName: corrector?.name ?? "Super Admin",
      correctionReason: c.correction_reason,
      oldTotalScore: roundTwo(
        Number(c.old_score_innovation) +
          Number(c.old_score_execution) +
          Number(c.old_score_presentation) +
          Number(c.old_score_impact)
      ),
      newTotalScore: roundTwo(
        Number(c.new_score_innovation) +
          Number(c.new_score_execution) +
          Number(c.new_score_presentation) +
          Number(c.new_score_impact)
      ),
      correctedAt: c.corrected_at,
    };
    const list = correctionsByEvalId.get(c.evaluation_id);
    if (list) {
      list.push(entry);
    } else {
      correctionsByEvalId.set(c.evaluation_id, [entry]);
    }
  }

  // Track assigned judges per team & evaluated pairs
  const assignedJudgesByTeam = new Map<string, Set<string>>();
  for (const a of assignments) {
    if (!teamInfoMap.has(a.team_id)) continue;
    let set = assignedJudgesByTeam.get(a.team_id);
    if (!set) {
      set = new Set();
      assignedJudgesByTeam.set(a.team_id, set);
    }
    set.add(a.judge_id);
  }

  const allEvaluations: AdminEvaluationDetail[] = [];
  const evalsByTeamId = new Map<string, AdminEvaluationDetail[]>();
  const evaluatedAssignedPairSet = new Set<string>();

  const seenEvaluationIds = new Set<string>();

  for (const ev of effectiveEvals) {
    if (!teamInfoMap.has(ev.team_id)) continue;
    seenEvaluationIds.add(ev.evaluation_id);
    const judgeInfo = profileMap.get(ev.judge_id);
    const rawEval = rawEvalById.get(ev.evaluation_id);

    const origComments =
      normalizeComment(ev.orig_comments) ??
      normalizeComment(rawEval?.comments);
    const effectiveComments = ev.is_corrected
      ? normalizeComment(ev.comments)
      : normalizeComment(ev.comments) ?? origComments;

    const detail: AdminEvaluationDetail = {
      evaluationId: ev.evaluation_id,
      teamId: ev.team_id,
      eventId: ev.event_id,
      judgeId: ev.judge_id,
      judgeName: judgeInfo?.name ?? "Unknown Judge",
      judgeEmail: judgeInfo?.email ?? "",
      scoreInnovation: Number(ev.score_innovation),
      scoreExecution: Number(ev.score_execution),
      scorePresentation: Number(ev.score_presentation),
      scoreImpact: Number(ev.score_impact),
      totalScore: Number(ev.total_score),
      comments: effectiveComments,
      origComments,
      submittedAt: ev.submitted_at,
      isCorrected: Boolean(ev.is_corrected),
      correctionReason: ev.correction_reason,
      correctedAt: ev.corrected_at,
      origTotalScore: Number(ev.orig_total_score),
      correctionHistory: correctionsByEvalId.get(ev.evaluation_id) ?? [],
    };

    allEvaluations.push(detail);

    const list = evalsByTeamId.get(ev.team_id);
    if (list) {
      list.push(detail);
    } else {
      evalsByTeamId.set(ev.team_id, [detail]);
    }

    if (assignedJudgesByTeam.get(ev.team_id)?.has(ev.judge_id)) {
      evaluatedAssignedPairSet.add(`${ev.judge_id}:${ev.team_id}`);
    }
  }

  // Fallback for any evaluation present in evaluations but missing from effective_evaluations
  for (const rawEv of rawEvaluations) {
    if (seenEvaluationIds.has(rawEv.id)) continue;
    if (!teamInfoMap.has(rawEv.team_id)) continue;
    const judgeInfo = profileMap.get(rawEv.judge_id);
    const origComments = normalizeComment(rawEv.comments);

    const detail: AdminEvaluationDetail = {
      evaluationId: rawEv.id,
      teamId: rawEv.team_id,
      eventId: rawEv.event_id,
      judgeId: rawEv.judge_id,
      judgeName: judgeInfo?.name ?? "Unknown Judge",
      judgeEmail: judgeInfo?.email ?? "",
      scoreInnovation: Number(rawEv.score_innovation),
      scoreExecution: Number(rawEv.score_execution),
      scorePresentation: Number(rawEv.score_presentation),
      scoreImpact: Number(rawEv.score_impact),
      totalScore: Number(rawEv.total_score),
      comments: origComments,
      origComments,
      submittedAt: rawEv.submitted_at,
      isCorrected: false,
      correctionReason: null,
      correctedAt: null,
      origTotalScore: Number(rawEv.total_score),
      correctionHistory: correctionsByEvalId.get(rawEv.id) ?? [],
    };

    allEvaluations.push(detail);

    const list = evalsByTeamId.get(rawEv.team_id);
    if (list) {
      list.push(detail);
    } else {
      evalsByTeamId.set(rawEv.team_id, [detail]);
    }

    if (assignedJudgesByTeam.get(rawEv.team_id)?.has(rawEv.judge_id)) {
      evaluatedAssignedPairSet.add(`${rawEv.judge_id}:${rawEv.team_id}`);
    }
  }

  let totalAssignedSlots = 0;
  let completedAssignedSlots = 0;

  const teamSummaries: AdminTeamEvaluationSummary[] = teams.map((team) => {
    const event = eventMap.get(team.event_id);
    const assignedSet = assignedJudgesByTeam.get(team.id) ?? new Set<string>();
    const assignedJudgeCount = assignedSet.size;
    totalAssignedSlots += assignedJudgeCount;

    let completedForTeam = 0;
    for (const judgeId of assignedSet) {
      if (evaluatedAssignedPairSet.has(`${judgeId}:${team.id}`)) {
        completedForTeam += 1;
      }
    }
    completedAssignedSlots += completedForTeam;

    const teamEvals = evalsByTeamId.get(team.id) ?? [];
    const evaluationCount = teamEvals.length;
    const pendingJudgeCount = Math.max(0, assignedJudgeCount - completedForTeam);

    let evaluationStatus: TeamEvalStatus;
    if (evaluationCount > 0 && pendingJudgeCount === 0) {
      evaluationStatus = "evaluated";
    } else if (evaluationCount > 0 && pendingJudgeCount > 0) {
      evaluationStatus = "partial";
    } else if (assignedJudgeCount > 0) {
      evaluationStatus = "pending";
    } else {
      evaluationStatus = "unassigned";
    }

    const avg = (getter: (item: AdminEvaluationDetail) => number) =>
      evaluationCount > 0
        ? roundTwo(
            teamEvals.reduce((sum, item) => sum + getter(item), 0) /
              evaluationCount
          )
        : null;

    return {
      teamId: team.id,
      teamName: team.name,
      teamCode: team.code,
      teamStatus: team.status,
      leaderName: team.leader_name,
      projectTitle: team.project_title,
      submissionUrl: team.submission_url,
      eventId: team.event_id,
      eventName: event?.name ?? "Unknown Event",
      eventStatus: event?.status ?? "upcoming",
      assignedJudgeCount,
      evaluationCount,
      pendingJudgeCount,
      evaluationStatus,
      avgInnovation: avg((e) => e.scoreInnovation),
      avgExecution: avg((e) => e.scoreExecution),
      avgPresentation: avg((e) => e.scorePresentation),
      avgImpact: avg((e) => e.scoreImpact),
      averageTotalScore: avg((e) => e.totalScore),
      evaluations: teamEvals,
    };
  });

  const recordedResults: AdminRecordedResultRow[] = results.map((r) => {
    const event = eventMap.get(r.event_id);
    const team = teamInfoMap.get(r.team_id);
    return {
      id: r.id,
      eventId: r.event_id,
      eventName: event?.name ?? "Unknown Event",
      teamId: r.team_id,
      teamName: team?.name ?? "Unknown Team",
      teamCode: team?.code ?? "—",
      projectTitle: team?.projectTitle ?? null,
      rank: r.rank,
      averageScore: r.average_score != null ? Number(r.average_score) : null,
      createdAt: r.created_at,
    };
  });

  return {
    events,
    teamSummaries,
    allEvaluations,
    recordedResults,
    totalAssignedSlots,
    completedAssignedSlots,
  };
}
