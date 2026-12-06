"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  History,
  Search,
  Users,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  AdminEvaluationDetail,
  AdminEventOption,
  AdminTeamEvaluationSummary,
  TeamEvalStatus,
} from "@/lib/admin-evaluations";

interface AdminEvaluationsClientProps {
  events: AdminEventOption[];
  teamSummaries: AdminTeamEvaluationSummary[];
  allEvaluations: AdminEvaluationDetail[];
  totalAssignedSlots: number;
  completedAssignedSlots: number;
}

const EVAL_STATUS_BADGE: Record<
  TeamEvalStatus,
  { label: string; variant: "green" | "orange" | "blue" | "muted" }
> = {
  evaluated: { label: "Evaluated", variant: "green" },
  partial: { label: "In Progress", variant: "blue" },
  pending: { label: "No Evaluations", variant: "orange" },
  unassigned: { label: "Unassigned", variant: "muted" },
};

export default function AdminEvaluationsClient({
  events,
  teamSummaries,
  allEvaluations,
  totalAssignedSlots,
  completedAssignedSlots,
}: AdminEvaluationsClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "evaluated" | "none" | "partial"
  >("all");
  const [viewMode, setViewMode] = useState<"teams" | "individual">("teams");
  const [expandedTeamIds, setExpandedTeamIds] = useState<Set<string>>(
    () => new Set()
  );

  const teamLookup = useMemo(
    () =>
      new Map(
        teamSummaries.map((t) => [
          t.teamId,
          {
            teamName: t.teamName,
            teamCode: t.teamCode,
            projectTitle: t.projectTitle,
            eventName: t.eventName,
          },
        ])
      ),
    [teamSummaries]
  );

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teamSummaries.filter((team) => {
      if (eventFilter !== "all" && team.eventId !== eventFilter) {
        return false;
      }
      if (statusFilter === "evaluated" && team.evaluationCount === 0) {
        return false;
      }
      if (statusFilter === "none" && team.evaluationCount > 0) {
        return false;
      }
      if (statusFilter === "partial" && team.evaluationStatus !== "partial") {
        return false;
      }
      if (!q) return true;
      const matchesTeam =
        team.teamName.toLowerCase().includes(q) ||
        team.teamCode.toLowerCase().includes(q) ||
        (team.projectTitle ?? "").toLowerCase().includes(q) ||
        team.eventName.toLowerCase().includes(q);
      if (matchesTeam) return true;
      return team.evaluations.some((ev) =>
        ev.judgeName.toLowerCase().includes(q)
      );
    });
  }, [teamSummaries, eventFilter, statusFilter, searchQuery]);

  const filteredIndividualEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEvaluations.filter((ev) => {
      if (eventFilter !== "all" && ev.eventId !== eventFilter) {
        return false;
      }
      if (!q) return true;
      const meta = teamLookup.get(ev.teamId);
      return (
        ev.judgeName.toLowerCase().includes(q) ||
        (meta?.teamName ?? "").toLowerCase().includes(q) ||
        (meta?.teamCode ?? "").toLowerCase().includes(q) ||
        (meta?.projectTitle ?? "").toLowerCase().includes(q) ||
        (meta?.eventName ?? "").toLowerCase().includes(q)
      );
    });
  }, [allEvaluations, eventFilter, searchQuery, teamLookup]);

  const evaluatedTeamCount = teamSummaries.filter(
    (t) => t.evaluationCount > 0
  ).length;
  const unevaluatedTeamCount = teamSummaries.length - evaluatedTeamCount;
  const completionPct =
    totalAssignedSlots > 0
      ? Math.round((completedAssignedSlots / totalAssignedSlots) * 100)
      : 0;

  function toggleExpanded(teamId: string) {
    setExpandedTeamIds((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) {
        next.delete(teamId);
      } else {
        next.add(teamId);
      }
      return next;
    });
  }

  return (
    <div className="space-y-6 text-[#F0F4FF]">
      <div>
        <h1 className="text-2xl font-bold">Evaluations Review</h1>
        <p className="mt-1 text-sm text-[#8192A2]">
          Compare judge scores, inspect feedback, review effective corrections,
          and monitor evaluation completion across events.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Submitted Evaluations</p>
              <p className="mt-1 text-3xl font-bold text-[#3A8DFF]">
                {allEvaluations.length}
              </p>
            </div>
            <ClipboardCheck className="h-6 w-6 text-[#3A8DFF]" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Evaluated Teams</p>
              <p className="mt-1 text-3xl font-bold text-emerald-400">
                {evaluatedTeamCount}
                <span className="text-base font-normal text-[#8192A2]">
                  {" "}
                  / {teamSummaries.length}
                </span>
              </p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Teams Without Scores</p>
              <p className="mt-1 text-3xl font-bold text-amber-400">
                {unevaluatedTeamCount}
              </p>
            </div>
            <Clock className="h-6 w-6 text-amber-400" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-[#F0F4FF]">
              Assigned Judge Evaluation Progress
            </span>
            <span className="text-xs text-[#8192A2]">
              {completedAssignedSlots} of {totalAssignedSlots} assigned
              evaluations submitted ({completionPct}%)
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B1020]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3A8DFF] to-emerald-400 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8192A2]" />
            <Input
              placeholder="Search team, code, project title, or judge..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <select
            aria-label="Filter evaluations by event"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="h-11 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
          >
            <option value="all">All Events ({events.length})</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.status})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={viewMode === "teams" ? "default" : "outline"}
            onClick={() => setViewMode("teams")}
          >
            Team Comparison
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "individual" ? "default" : "outline"}
            onClick={() => setViewMode("individual")}
          >
            Individual Evaluations ({allEvaluations.length})
          </Button>
        </div>
      </div>

      {viewMode === "teams" && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: `All Teams (${teamSummaries.length})` },
              { key: "evaluated", label: `Evaluated (${evaluatedTeamCount})` },
              { key: "none", label: `No Evaluations (${unevaluatedTeamCount})` },
              { key: "partial", label: "Partially Evaluated" },
            ] as const
          ).map((item) => (
            <Button
              key={item.key}
              type="button"
              size="sm"
              variant={statusFilter === item.key ? "secondary" : "outline"}
              onClick={() => setStatusFilter(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      {teamSummaries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-3 h-8 w-8 text-[#8192A2]" />
            <p className="text-base font-medium text-[#F0F4FF]">
              No teams registered yet.
            </p>
            <p className="mt-1 text-sm text-[#8192A2]">
              Create events, register teams, and assign judges to begin
              collecting evaluations.
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "teams" ? (
        filteredTeams.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#8192A2]">
              No teams match your current filters.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredTeams.map((team) => {
              const statusBadge = EVAL_STATUS_BADGE[team.evaluationStatus];
              const isExpanded = expandedTeamIds.has(team.teamId);

              return (
                <Card key={team.teamId} className="border-[#1E2D4D]">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-[#F0F4FF]">
                            {team.teamName}
                          </h2>
                          <span className="rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-2 py-0.5 font-mono text-xs text-[#3A8DFF]">
                            {team.teamCode}
                          </span>
                          <Badge
                            label={statusBadge.label}
                            variant={statusBadge.variant}
                          />
                        </div>

                        <p className="text-xs text-[#8192A2]">
                          Project:{" "}
                          <strong className="font-medium text-[#F0F4FF]">
                            {team.projectTitle || "No project title set"}
                          </strong>{" "}
                          · Event: {team.eventName}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <div className="text-left sm:text-right">
                          <p className="text-xs text-[#8192A2]">
                            Judges Submitted
                          </p>
                          <p className="text-sm font-semibold text-[#F0F4FF]">
                            {team.evaluationCount}{" "}
                            <span className="font-normal text-[#8192A2]">
                              / {team.assignedJudgeCount} assigned
                            </span>
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#1E2D4D] bg-[#0B1020]/60 px-4 py-2 text-right">
                          <p className="text-[11px] uppercase tracking-wider text-[#8192A2]">
                            Team Avg
                          </p>
                          <p className="text-lg font-bold tabular-nums text-[#3A8DFF]">
                            {team.averageTotalScore != null
                              ? `${team.averageTotalScore}/100`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {team.evaluationCount === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#1E2D4D] bg-[#0B1020]/30 px-4 py-3 text-xs text-[#8192A2]">
                        {team.assignedJudgeCount > 0
                          ? `Awaiting evaluations from ${team.assignedJudgeCount} assigned ${
                              team.assignedJudgeCount === 1 ? "judge" : "judges"
                            }.`
                          : "No judges assigned to this team yet."}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                          <div className="rounded-lg border border-[#1E2D4D] bg-[#0B1020]/40 p-2.5">
                            <span className="text-[#8192A2]">
                              Avg Innovation
                            </span>
                            <p className="mt-0.5 font-semibold text-[#3A8DFF]">
                              {team.avgInnovation}/25
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#1E2D4D] bg-[#0B1020]/40 p-2.5">
                            <span className="text-[#8192A2]">
                              Avg Execution
                            </span>
                            <p className="mt-0.5 font-semibold text-[#8B5CF6]">
                              {team.avgExecution}/25
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#1E2D4D] bg-[#0B1020]/40 p-2.5">
                            <span className="text-[#8192A2]">
                              Avg Presentation
                            </span>
                            <p className="mt-0.5 font-semibold text-emerald-400">
                              {team.avgPresentation}/25
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#1E2D4D] bg-[#0B1020]/40 p-2.5">
                            <span className="text-[#8192A2]">Avg Impact</span>
                            <p className="mt-0.5 font-semibold text-amber-400">
                              {team.avgImpact}/25
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/40 p-3.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8192A2]">
                            Judge Feedback ({team.evaluationCount})
                          </p>
                          <div className="space-y-2">
                            {team.evaluations.map((ev) => (
                              <div
                                key={`fb-${ev.evaluationId}`}
                                className="rounded-lg border border-[#1E2D4D]/70 bg-[#131B2E]/50 px-3 py-2 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-[#F0F4FF]">
                                    {ev.judgeName}
                                  </span>
                                  <span className="font-mono text-[#3A8DFF]">
                                    {ev.totalScore}/100
                                  </span>
                                </div>
                                <p
                                  className={`mt-1 whitespace-pre-wrap ${
                                    ev.comments?.trim()
                                      ? "text-[#F0F4FF]"
                                      : "italic text-[#8192A2]"
                                  }`}
                                >
                                  {ev.comments?.trim()
                                    ? ev.comments
                                    : "No feedback provided"}
                                </p>
                                {ev.isCorrected &&
                                  ev.origComments &&
                                  ev.origComments !== ev.comments && (
                                    <p className="mt-1 text-[11px] text-amber-200/80">
                                      Original feedback: {ev.origComments}
                                    </p>
                                  )}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => toggleExpanded(team.teamId)}
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" />
                                Hide Judge Score Breakdown
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" />
                                Compare Judge Scores ({team.evaluationCount})
                              </>
                            )}
                          </Button>
                        </div>

                        {isExpanded && (
                          <div className="overflow-x-auto rounded-xl border border-[#1E2D4D] bg-[#0B1020]/60 p-4">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-[#1E2D4D] uppercase text-[#8192A2]">
                                  <th className="py-2 pr-3">Judge</th>
                                  <th className="py-2 pr-3">Innov</th>
                                  <th className="py-2 pr-3">Exec</th>
                                  <th className="py-2 pr-3">Pres</th>
                                  <th className="py-2 pr-3">Impact</th>
                                  <th className="py-2 pr-3">Total</th>
                                  <th className="py-2 pr-3">Comments</th>
                                  <th className="py-2">Submitted</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1E2D4D]">
                                {team.evaluations.map((ev) => (
                                  <tr
                                    key={ev.evaluationId}
                                    className="align-top text-[#F0F4FF]"
                                  >
                                    <td className="py-2.5 pr-3">
                                      <p className="font-medium">
                                        {ev.judgeName}
                                      </p>
                                      {ev.isCorrected && (
                                        <span className="mt-1 inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                          <History className="h-2.5 w-2.5" />
                                          Corrected (Orig: {ev.origTotalScore})
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#3A8DFF]">
                                      {ev.scoreInnovation}/25
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#8B5CF6]">
                                      {ev.scoreExecution}/25
                                    </td>
                                    <td className="py-2.5 pr-3 text-emerald-400">
                                      {ev.scorePresentation}/25
                                    </td>
                                    <td className="py-2.5 pr-3 text-amber-400">
                                      {ev.scoreImpact}/25
                                    </td>
                                    <td className="py-2.5 pr-3 font-bold">
                                      {ev.totalScore}/100
                                    </td>
                                    <td className="max-w-xs py-2.5 pr-3 text-[#8192A2]">
                                      <p className="whitespace-pre-wrap">
                                        {ev.comments?.trim()
                                          ? ev.comments
                                          : "No feedback provided"}
                                      </p>
                                      {ev.isCorrected &&
                                        ev.origComments &&
                                        ev.origComments !== ev.comments && (
                                          <p className="mt-1 text-[11px] text-amber-200/80">
                                            Original feedback:{" "}
                                            {ev.origComments}
                                          </p>
                                        )}
                                      {ev.correctionHistory.length > 0 && (
                                        <div className="mt-1.5 space-y-1 border-t border-[#1E2D4D] pt-1.5 text-[11px] text-amber-200/80">
                                          {ev.correctionHistory.map((c) => (
                                            <p key={c.id}>
                                              Corrected by {c.correctedByName} (
                                              {c.oldTotalScore} →{" "}
                                              {c.newTotalScore}):{" "}
                                              {c.correctionReason}
                                            </p>
                                          ))}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 text-[#8192A2]">
                                      {new Date(
                                        ev.submittedAt
                                      ).toLocaleString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : filteredIndividualEvaluations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-[#8192A2]">
            No evaluations submitted yet.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              All Submitted Evaluations ({filteredIndividualEvaluations.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2D4D] text-xs uppercase text-[#8192A2]">
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Team &amp; Project</th>
                    <th className="py-3 pr-4">Judge</th>
                    <th className="py-3 pr-3">Innov</th>
                    <th className="py-3 pr-3">Exec</th>
                    <th className="py-3 pr-3">Pres</th>
                    <th className="py-3 pr-3">Impact</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Feedback</th>
                    <th className="py-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2D4D]">
                  {filteredIndividualEvaluations.map((ev) => {
                    const meta = teamLookup.get(ev.teamId);
                    return (
                      <tr
                        key={ev.evaluationId}
                        className="align-top text-[#F0F4FF]"
                      >
                        <td className="py-3 pr-4 text-[#8192A2]">
                          {meta?.eventName ?? "Unknown Event"}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium">
                            {meta
                              ? `${meta.teamName} (${meta.teamCode})`
                              : "Unknown Team"}
                          </p>
                          <p className="text-xs text-[#8192A2]">
                            {meta?.projectTitle || "No project title"}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <p>{ev.judgeName}</p>
                          {ev.isCorrected && (
                            <Badge label="Corrected" variant="orange" />
                          )}
                        </td>
                        <td className="py-3 pr-3 text-[#3A8DFF]">
                          {ev.scoreInnovation}/25
                        </td>
                        <td className="py-3 pr-3 text-[#8B5CF6]">
                          {ev.scoreExecution}/25
                        </td>
                        <td className="py-3 pr-3 text-emerald-400">
                          {ev.scorePresentation}/25
                        </td>
                        <td className="py-3 pr-3 text-amber-400">
                          {ev.scoreImpact}/25
                        </td>
                        <td className="py-3 pr-4">
                          <Badge label={`${ev.totalScore}/100`} variant="blue" />
                        </td>
                        <td className="max-w-xs py-3 pr-4 text-xs">
                          <p
                            className={`whitespace-pre-wrap ${
                              ev.comments?.trim()
                                ? "text-[#F0F4FF]"
                                : "italic text-[#8192A2]"
                            }`}
                          >
                            {ev.comments?.trim()
                              ? ev.comments
                              : "No feedback provided"}
                          </p>
                          {ev.isCorrected &&
                            ev.origComments &&
                            ev.origComments !== ev.comments && (
                              <p className="mt-1 text-[11px] text-amber-200/80">
                                Original feedback: {ev.origComments}
                              </p>
                            )}
                        </td>
                        <td className="py-3 text-xs text-[#8192A2]">
                          {new Date(ev.submittedAt).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
