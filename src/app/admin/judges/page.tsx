import { Suspense } from "react";
import { connection } from "next/server";
import JudgesManager, {
  type DetailedAssignmentRow,
  type JudgeAccountSummary,
  type JudgeEventProgressSummary,
} from "@/components/admin/JudgesManager";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

async function JudgesContent() {
  await connection();
  const profile = await requireRole("super_admin");

  const supabase = await createClient();

  const [
    { data: judges, error: judgesError },
    { data: assignments, error: assignmentsError },
    { data: evaluations, error: evaluationsError },
    { data: events, error: eventsError },
    { data: teams, error: teamsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, created_at")
      .eq("role", "judge")
      .order("created_at", { ascending: false }),
    supabase
      .from("judge_assignments")
      .select("judge_id, team_id, event_id, assigned_at")
      .order("assigned_at", { ascending: false }),
    supabase.from("evaluations").select("judge_id, team_id, event_id"),
    supabase
      .from("events")
      .select("id, name, status")
      .order("created_at", { ascending: false }),
    supabase
      .from("teams")
      .select("id, event_id, name, code, status")
      .eq("is_deleted", false)
      .order("name", { ascending: true }),
  ]);

  if (judgesError) throw new Error(judgesError.message);
  if (assignmentsError) throw new Error(assignmentsError.message);
  if (evaluationsError) throw new Error(evaluationsError.message);
  if (eventsError) throw new Error(eventsError.message);
  if (teamsError) throw new Error(teamsError.message);

  const judgeRows = judges ?? [];
  const assignmentRows = assignments ?? [];
  const evaluationRows = evaluations ?? [];
  const eventRows = events ?? [];
  const teamRows = teams ?? [];

  const eventMap = new Map(eventRows.map((e) => [e.id, e.name]));
  const teamMap = new Map(
    teamRows.map((t) => [t.id, { name: t.name, code: t.code }])
  );
  const judgeProfileMap = new Map(
    judgeRows.map((j) => [
      j.id,
      { label: j.full_name || j.email, email: j.email },
    ])
  );

  const eventsByJudge = new Map<string, Set<string>>();
  const teamsCountByJudge = new Map<string, number>();
  for (const row of assignmentRows) {
    if (!eventsByJudge.has(row.judge_id)) {
      eventsByJudge.set(row.judge_id, new Set());
    }
    eventsByJudge.get(row.judge_id)?.add(row.event_id);
    teamsCountByJudge.set(
      row.judge_id,
      (teamsCountByJudge.get(row.judge_id) ?? 0) + 1
    );
  }

  const evalsByJudge = new Map<string, number>();
  const evalPairSet = new Set<string>();
  for (const ev of evaluationRows) {
    evalsByJudge.set(ev.judge_id, (evalsByJudge.get(ev.judge_id) ?? 0) + 1);
    evalPairSet.add(`${ev.judge_id}:${ev.team_id}`);
  }

  const judgeSummaries: JudgeAccountSummary[] = judgeRows.map((judge) => ({
    id: judge.id,
    fullName: judge.full_name,
    email: judge.email,
    eventsAssigned: eventsByJudge.get(judge.id)?.size ?? 0,
    teamsAssigned: teamsCountByJudge.get(judge.id) ?? 0,
    evaluationsDone: evalsByJudge.get(judge.id) ?? 0,
  }));

  const assignmentSummaryMap = new Map<string, JudgeEventProgressSummary>();
  const detailedAssignments: DetailedAssignmentRow[] = [];

  for (const row of assignmentRows) {
    const judgeInfo = judgeProfileMap.get(row.judge_id);
    const teamInfo = teamMap.get(row.team_id);
    const eventName = eventMap.get(row.event_id) ?? "Unknown Event";
    const judgeLabel = judgeInfo?.label ?? "Unknown Judge";
    const isEvaluated = evalPairSet.has(`${row.judge_id}:${row.team_id}`);

    // Skip assignments for soft-deleted teams in active roster management
    if (teamInfo) {
      detailedAssignments.push({
        judgeId: row.judge_id,
        judgeLabel,
        judgeEmail: judgeInfo?.email ?? "",
        teamId: row.team_id,
        teamName: teamInfo.name,
        teamCode: teamInfo.code,
        eventId: row.event_id,
        eventName,
        assignedAt: row.assigned_at,
        isEvaluated,
      });
    }

    const key = `${row.judge_id}:${row.event_id}`;
    const current = assignmentSummaryMap.get(key) ?? {
      judgeId: row.judge_id,
      judgeLabel,
      eventId: row.event_id,
      eventName,
      assignedTeams: 0,
      evaluatedTeams: 0,
    };
    current.assignedTeams += 1;
    if (isEvaluated) {
      current.evaluatedTeams += 1;
    }
    assignmentSummaryMap.set(key, current);
  }

  return (
    <JudgesManager
      judges={judgeSummaries}
      events={eventRows}
      teams={teamRows}
      assignmentSummaries={Array.from(assignmentSummaryMap.values())}
      detailedAssignments={detailedAssignments}
      totalEvaluations={evaluationRows.length}
      canManageAccounts={profile.role === "super_admin"}
    />
  );
}

export default function AdminJudgesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <JudgesContent />
    </Suspense>
  );
}
