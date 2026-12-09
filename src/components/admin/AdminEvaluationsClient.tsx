"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  History,
  MessageSquare,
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
    <div className="space-y-6 text-[#F8FAFC]">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Evaluations Review
        </h1>
        <p className="mt-1 text-sm text-[#A1AEC2]">
          Compare judge scores, inspect qualitative feedback, review score
          corrections, and track evaluation completion across events.
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          className="relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/45 hover:bg-[#19233B]"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 100% 0%, rgba(139,92,246,0.18), transparent 60%)",
          }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]" />
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#A1AEC2]">
                Submitted Evaluations
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#F8FAFC]">
                {allEvaluations.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/18 text-[#C4B5FD]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#34D399]/45 hover:bg-[#19233B]"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 100% 0%, rgba(52,211,153,0.18), transparent 60%)",
          }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#34D399] to-[#22D3EE]" />
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#A1AEC2]">
                Evaluated Teams
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#34D399]">
                {evaluatedTeamCount}
                <span className="text-base font-medium text-[#A1AEC2]">
                  {" "}
                  / {teamSummaries.length}
                </span>
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#34D399]/40 bg-[#34D399]/18 text-[#6EE7B7]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FBBF24]/45 hover:bg-[#19233B]"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 100% 0%, rgba(251,191,36,0.16), transparent 60%)",
          }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#FBBF24] to-[#FB7185]" />
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#A1AEC2]">
                Teams Without Scores
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#FBBF24]">
                {unevaluatedTeamCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/16 text-[#FDE68A]">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-[#F8FAFC]">
              Assigned Judge Evaluation Progress
            </span>
            <span className="text-xs font-medium tabular-nums text-[#A1AEC2]">
              {completedAssignedSlots} of {totalAssignedSlots} assigned
              evaluations submitted ({completionPct}%)
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-[#2B3852] bg-[#0B1020]">
            <div
              className="es-bar-grow h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#34D399]"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-[#2B3852] bg-[#151D31] p-4 shadow-[0_8px_24px_rgba(4,7,17,0.35)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1AEC2]" />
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
              className="h-10 rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
            >
              <option value="all">All Events ({events.length})</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.status})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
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
          <div className="flex flex-wrap gap-1.5 border-t border-[#2B3852] pt-3">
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
                variant={statusFilter === item.key ? "secondary" : "ghost"}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {teamSummaries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2B3852] bg-[#1C2740] text-[#22D3EE]">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold text-[#F8FAFC]">
              No teams registered yet.
            </p>
            <p className="mt-1 text-sm text-[#A1AEC2]">
              Create events, register teams, and assign judges to begin
              collecting evaluations.
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "teams" ? (
        filteredTeams.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#A1AEC2]">
              No teams match your current filters.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredTeams.map((team) => {
              const statusBadge = EVAL_STATUS_BADGE[team.evaluationStatus];
              const isExpanded = expandedTeamIds.has(team.teamId);

              return (
                <Card
                  key={team.teamId}
                  className="transition-all duration-200 hover:border-[#3F5378] hover:bg-[#19233B]"
                >
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-[#F8FAFC]">
                            {team.teamName}
                          </h2>
                          <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                            {team.teamCode}
                          </span>
                          <Badge
                            label={statusBadge.label}
                            variant={statusBadge.variant}
                          />
                        </div>

                        <p className="text-xs text-[#A1AEC2]">
                          Project:{" "}
                          <strong className="font-semibold text-[#F8FAFC]">
                            {team.projectTitle || "No project title set"}
                          </strong>{" "}
                          · Event: {team.eventName}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#A1AEC2]">
                            Judges Submitted
                          </p>
                          <p className="text-sm font-semibold tabular-nums text-[#F8FAFC]">
                            {team.evaluationCount}{" "}
                            <span className="font-normal text-[#A1AEC2]">
                              / {team.assignedJudgeCount} assigned
                            </span>
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#8B5CF6]/40 bg-gradient-to-br from-[#8B5CF6]/20 to-[#22D3EE]/12 px-4 py-2 text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                            Team Avg
                          </p>
                          <p className="text-lg font-bold tabular-nums text-[#F8FAFC]">
                            {team.averageTotalScore != null
                              ? `${team.averageTotalScore}/100`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {team.evaluationCount === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#2B3852] bg-[#0B1020]/50 px-4 py-3 text-xs text-[#A1AEC2]">
                        {team.assignedJudgeCount > 0
                          ? `Awaiting evaluations from ${team.assignedJudgeCount} assigned ${
                              team.assignedJudgeCount === 1 ? "judge" : "judges"
                            }.`
                          : "No judges assigned to this team yet."}
                      </div>
                    ) : (
                      <>
                        {/* Criteria averages */}
                        <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                          <div className="rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-3">
                            <span className="flex items-center gap-1.5 font-medium text-[#A1AEC2]">
                              <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
                              Avg Innovation
                            </span>
                            <p className="mt-1 text-sm font-bold tabular-nums text-[#F8FAFC]">
                              {team.avgInnovation}
                              <span className="text-xs font-normal text-[#A1AEC2]">
                                /25
                              </span>
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-3">
                            <span className="flex items-center gap-1.5 font-medium text-[#A1AEC2]">
                              <span className="h-2 w-2 rounded-full bg-[#22D3EE]" />
                              Avg Execution
                            </span>
                            <p className="mt-1 text-sm font-bold tabular-nums text-[#F8FAFC]">
                              {team.avgExecution}
                              <span className="text-xs font-normal text-[#A1AEC2]">
                                /25
                              </span>
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-3">
                            <span className="flex items-center gap-1.5 font-medium text-[#A1AEC2]">
                              <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                              Avg Presentation
                            </span>
                            <p className="mt-1 text-sm font-bold tabular-nums text-[#F8FAFC]">
                              {team.avgPresentation}
                              <span className="text-xs font-normal text-[#A1AEC2]">
                                /25
                              </span>
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-3">
                            <span className="flex items-center gap-1.5 font-medium text-[#A1AEC2]">
                              <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
                              Avg Impact
                            </span>
                            <p className="mt-1 text-sm font-bold tabular-nums text-[#F8FAFC]">
                              {team.avgImpact}
                              <span className="text-xs font-normal text-[#A1AEC2]">
                                /25
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Judge feedback */}
                        <div className="space-y-2.5 rounded-xl border border-[#2B3852] bg-[#0B1020]/55 p-4">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                            <MessageSquare className="h-3.5 w-3.5 text-[#22D3EE]" />
                            Judge Feedback ({team.evaluationCount})
                          </p>
                          <div className="space-y-2">
                            {team.evaluations.map((ev) => (
                              <div
                                key={`fb-${ev.evaluationId}`}
                                className="rounded-xl border border-[#2B3852] bg-[#151D31] px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-[#F8FAFC]">
                                    {ev.judgeName}
                                  </span>
                                  <span className="rounded-md border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono font-semibold text-[#C4B5FD]">
                                    {ev.totalScore}/100
                                  </span>
                                </div>
                                <p
                                  className={`mt-1.5 whitespace-pre-wrap leading-relaxed ${
                                    ev.comments?.trim()
                                      ? "text-[#CBD5E1]"
                                      : "italic text-[#A1AEC2]/70"
                                  }`}
                                >
                                  {ev.comments?.trim()
                                    ? ev.comments
                                    : "No feedback provided"}
                                </p>
                                {ev.isCorrected &&
                                  ev.origComments &&
                                  ev.origComments !== ev.comments && (
                                    <p className="mt-1 text-[11px] text-[#FBBF24]">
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
                          <div className="es-dropdown-in overflow-x-auto rounded-xl border border-[#2B3852] bg-[#0B1020]/70 p-4">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-[#2B3852] font-semibold uppercase tracking-wider text-[#A1AEC2]">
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
                              <tbody className="divide-y divide-[#2B3852]/70">
                                {team.evaluations.map((ev) => (
                                  <tr
                                    key={ev.evaluationId}
                                    className="align-top text-[#F8FAFC]"
                                  >
                                    <td className="py-2.5 pr-3">
                                      <p className="font-semibold">
                                        {ev.judgeName}
                                      </p>
                                      {ev.isCorrected && (
                                        <span className="mt-1 inline-flex items-center gap-1 rounded border border-[#FBBF24]/40 bg-[#FBBF24]/14 px-1.5 py-0.5 text-[10px] font-medium text-[#FDE68A]">
                                          <History className="h-2.5 w-2.5" />
                                          Corrected (Orig: {ev.origTotalScore})
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 pr-3 font-medium tabular-nums text-[#C4B5FD]">
                                      {ev.scoreInnovation}/25
                                    </td>
                                    <td className="py-2.5 pr-3 font-medium tabular-nums text-[#67E8F9]">
                                      {ev.scoreExecution}/25
                                    </td>
                                    <td className="py-2.5 pr-3 font-medium tabular-nums text-[#6EE7B7]">
                                      {ev.scorePresentation}/25
                                    </td>
                                    <td className="py-2.5 pr-3 font-medium tabular-nums text-[#FDA4AF]">
                                      {ev.scoreImpact}/25
                                    </td>
                                    <td className="py-2.5 pr-3 font-bold tabular-nums">
                                      {ev.totalScore}/100
                                    </td>
                                    <td className="max-w-xs py-2.5 pr-3 text-[#CBD5E1]">
                                      <p className="whitespace-pre-wrap">
                                        {ev.comments?.trim()
                                          ? ev.comments
                                          : "No feedback provided"}
                                      </p>
                                      {ev.isCorrected &&
                                        ev.origComments &&
                                        ev.origComments !== ev.comments && (
                                          <p className="mt-1 text-[11px] text-[#FBBF24]">
                                            Original feedback:{" "}
                                            {ev.origComments}
                                          </p>
                                        )}
                                      {ev.correctionHistory.length > 0 && (
                                        <div className="mt-1.5 space-y-1 border-t border-[#2B3852] pt-1.5 text-[11px] text-[#FBBF24]">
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
                                    <td className="py-2.5 tabular-nums text-[#A1AEC2]">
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
          <CardContent className="py-10 text-center text-sm text-[#A1AEC2]">
            No evaluations submitted yet.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b border-[#2B3852]">
            <CardTitle>
              All Submitted Evaluations ({filteredIndividualEvaluations.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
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
                <tbody className="divide-y divide-[#2B3852]/70">
                  {filteredIndividualEvaluations.map((ev) => {
                    const meta = teamLookup.get(ev.teamId);
                    return (
                      <tr
                        key={ev.evaluationId}
                        className="align-top text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                      >
                        <td className="py-3.5 pr-4 text-[#A1AEC2]">
                          {meta?.eventName ?? "Unknown Event"}
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold">
                            {meta
                              ? `${meta.teamName} (${meta.teamCode})`
                              : "Unknown Team"}
                          </p>
                          <p className="text-xs text-[#A1AEC2]">
                            {meta?.projectTitle || "No project title"}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-medium">{ev.judgeName}</p>
                          {ev.isCorrected && (
                            <Badge label="Corrected" variant="orange" />
                          )}
                        </td>
                        <td className="py-3.5 pr-3 font-medium tabular-nums text-[#C4B5FD]">
                          {ev.scoreInnovation}/25
                        </td>
                        <td className="py-3.5 pr-3 font-medium tabular-nums text-[#67E8F9]">
                          {ev.scoreExecution}/25
                        </td>
                        <td className="py-3.5 pr-3 font-medium tabular-nums text-[#6EE7B7]">
                          {ev.scorePresentation}/25
                        </td>
                        <td className="py-3.5 pr-3 font-medium tabular-nums text-[#FDA4AF]">
                          {ev.scoreImpact}/25
                        </td>
                        <td className="py-3.5 pr-4">
                          <Badge label={`${ev.totalScore}/100`} variant="violet" />
                        </td>
                        <td className="max-w-xs py-3.5 pr-4 text-xs">
                          <p
                            className={`whitespace-pre-wrap ${
                              ev.comments?.trim()
                                ? "text-[#CBD5E1]"
                                : "italic text-[#A1AEC2]/70"
                            }`}
                          >
                            {ev.comments?.trim()
                              ? ev.comments
                              : "No feedback provided"}
                          </p>
                          {ev.isCorrected &&
                            ev.origComments &&
                            ev.origComments !== ev.comments && (
                              <p className="mt-1 text-[11px] text-[#FBBF24]">
                                Original feedback: {ev.origComments}
                              </p>
                            )}
                        </td>
                        <td className="py-3.5 text-xs tabular-nums text-[#A1AEC2]">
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
