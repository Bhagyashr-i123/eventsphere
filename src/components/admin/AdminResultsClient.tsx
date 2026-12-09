"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Award,
  ChevronDown,
  ChevronUp,
  Save,
  ShieldAlert,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  clearEventWinnersAction,
  saveEventWinnersAction,
} from "@/app/actions/admin-results";
import type {
  AdminEventOption,
  AdminRecordedResultRow,
  AdminTeamEvaluationSummary,
} from "@/lib/admin-evaluations";

interface AdminResultsClientProps {
  events: AdminEventOption[];
  teamSummaries: AdminTeamEvaluationSummary[];
  recordedResults: AdminRecordedResultRow[];
}

const RANK_LABELS: Record<number, string> = {
  1: "1st Place",
  2: "2nd Place",
  3: "3rd Place",
};

const RANK_BADGE_VARIANT: Record<number, "orange" | "blue" | "violet"> = {
  1: "orange",
  2: "violet",
  3: "blue",
};

export default function AdminResultsClient({
  events,
  teamSummaries,
  recordedResults,
}: AdminResultsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedEventId, setSelectedEventId] = useState<string>(
    events[0]?.id ?? ""
  );
  const effectiveEventId = events.some((e) => e.id === selectedEventId)
    ? selectedEventId
    : events[0]?.id ?? "";

  const savedByEventAndTeam = useMemo(() => {
    const map = new Map<string, AdminRecordedResultRow>();
    for (const r of recordedResults) {
      map.set(`${r.eventId}:${r.teamId}`, r);
    }
    return map;
  }, [recordedResults]);

  const savedPodiumForEvent = useMemo(() => {
    const rows = recordedResults.filter(
      (r) => r.eventId === effectiveEventId && r.rank != null
    );
    return {
      first: rows.find((r) => r.rank === 1)?.teamId ?? "",
      second: rows.find((r) => r.rank === 2)?.teamId ?? "",
      third: rows.find((r) => r.rank === 3)?.teamId ?? "",
      hasSaved: rows.length > 0,
    };
  }, [recordedResults, effectiveEventId]);

  const [firstTeamId, setFirstTeamId] = useState<string>(
    savedPodiumForEvent.first
  );
  const [secondTeamId, setSecondTeamId] = useState<string>(
    savedPodiumForEvent.second
  );
  const [thirdTeamId, setThirdTeamId] = useState<string>(
    savedPodiumForEvent.third
  );
  const [expandedTeamIds, setExpandedTeamIds] = useState<Set<string>>(
    () => new Set()
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const eventTeamsSorted = useMemo(() => {
    const list = teamSummaries.filter(
      (t) => t.eventId === effectiveEventId && t.teamStatus !== "disqualified"
    );
    return [...list].sort((a, b) => {
      if (a.averageTotalScore == null && b.averageTotalScore == null) {
        return a.teamName.localeCompare(b.teamName);
      }
      if (a.averageTotalScore == null) return 1;
      if (b.averageTotalScore == null) return -1;
      if (b.averageTotalScore !== a.averageTotalScore) {
        return b.averageTotalScore - a.averageTotalScore;
      }
      return b.evaluationCount - a.evaluationCount;
    });
  }, [teamSummaries, effectiveEventId]);

  const activeFirstId = eventTeamsSorted.some((t) => t.teamId === firstTeamId)
    ? firstTeamId
    : savedPodiumForEvent.first;
  const activeSecondId = eventTeamsSorted.some((t) => t.teamId === secondTeamId)
    ? secondTeamId
    : savedPodiumForEvent.second;
  const activeThirdId = eventTeamsSorted.some((t) => t.teamId === thirdTeamId)
    ? thirdTeamId
    : savedPodiumForEvent.third;

  const hasDuplicatePodiumSelection = useMemo(() => {
    const chosen = [activeFirstId, activeSecondId, activeThirdId].filter(
      Boolean
    );
    return new Set(chosen).size !== chosen.length;
  }, [activeFirstId, activeSecondId, activeThirdId]);

  const hasUnevaluatedWinnerSelected = useMemo(() => {
    const chosen = [activeFirstId, activeSecondId, activeThirdId].filter(
      Boolean
    );
    return chosen.some((id) => {
      const team = eventTeamsSorted.find((t) => t.teamId === id);
      return team ? team.evaluationCount === 0 : false;
    });
  }, [activeFirstId, activeSecondId, activeThirdId, eventTeamsSorted]);

  function handleEventChange(nextEventId: string) {
    setSelectedEventId(nextEventId);
    setConfirmClear(false);
    setFeedback(null);
    const nextRows = recordedResults.filter(
      (r) => r.eventId === nextEventId && r.rank != null
    );
    setFirstTeamId(nextRows.find((r) => r.rank === 1)?.teamId ?? "");
    setSecondTeamId(nextRows.find((r) => r.rank === 2)?.teamId ?? "");
    setThirdTeamId(nextRows.find((r) => r.rank === 3)?.teamId ?? "");
  }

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

  function handleSaveWinners(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    if (!effectiveEventId || !activeFirstId) {
      setFeedback({
        type: "error",
        text: "Please select at least a 1st place winner.",
      });
      return;
    }

    if (hasDuplicatePodiumSelection) {
      setFeedback({
        type: "error",
        text: "1st, 2nd, and 3rd place winners must be different teams.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveEventWinnersAction({
          event_id: effectiveEventId,
          first_team_id: activeFirstId,
          second_team_id: activeSecondId,
          third_team_id: activeThirdId,
        });

        if (!result.ok) {
          setFeedback({ type: "error", text: result.error });
          return;
        }

        setFeedback({ type: "success", text: result.message });
        router.refresh();
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to save winner selections.",
        });
      }
    });
  }

  function handleClearWinners() {
    if (!effectiveEventId) return;
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await clearEventWinnersAction(effectiveEventId);
        if (!result.ok) {
          setFeedback({ type: "error", text: result.error });
          setConfirmClear(false);
          return;
        }

        setFirstTeamId("");
        setSecondTeamId("");
        setThirdTeamId("");
        setConfirmClear(false);
        setFeedback({ type: "success", text: result.message });
        router.refresh();
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to clear recorded winners.",
        });
        setConfirmClear(false);
      }
    });
  }

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Results &amp; Winners
          </h1>
          <p className="mt-1 text-sm text-[#A1AEC2]">
            Compare computed team standings and manually record 1st, 2nd, and
            3rd place winners.
          </p>
        </div>

        {events.length > 0 && (
          <div className="w-full sm:w-72">
            <select
              aria-label="Select event for results"
              value={effectiveEventId}
              onChange={(e) => handleEventChange(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#151D31] px-3.5 text-sm font-medium text-[#F8FAFC] shadow-[0_4px_14px_rgba(4,7,17,0.35)] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.status})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/12 px-4 py-3 text-sm text-[#FDE68A]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#FBBF24]" />
        <span>
          Results and winners are strictly internal to Super Admins. Winners are
          never declared automatically or published publicly.
        </span>
      </div>

      {feedback && (
        <div
          className={`es-dropdown-in flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-[#34D399]/40 bg-[#34D399]/14 text-[#A7F3D0]"
              : "border-[#FB7185]/45 bg-[#FB7185]/14 text-[#FECDD3]"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-4 cursor-pointer opacity-75 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2B3852] bg-[#1C2740] text-[#FBBF24]">
              <Trophy className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold text-[#F8FAFC]">
              No events created yet.
            </p>
            <p className="mt-1 text-sm text-[#A1AEC2]">
              Create an event, collect judge evaluations, and then select
              winners here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Manual Podium Selection */}
          <Card className="border-[#8B5CF6]/35">
            <CardHeader className="border-b border-[#2B3852]">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#FBBF24]" />
                Manual Winner Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {eventTeamsSorted.length === 0 ? (
                <p className="py-4 text-sm text-[#A1AEC2]">
                  No eligible active teams in this event yet.
                </p>
              ) : (
                <form onSubmit={handleSaveWinners} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-2 rounded-xl border border-[#FBBF24]/45 bg-gradient-to-br from-[#FBBF24]/16 to-[#1C2740] p-4">
                      <Label
                        htmlFor="winner-first"
                        className="flex items-center gap-1.5 text-[#FDE68A]"
                      >
                        <Award className="h-3.5 w-3.5 text-[#FBBF24]" />
                        1st Place Winner *
                      </Label>
                      <select
                        id="winner-first"
                        required
                        value={activeFirstId}
                        onChange={(e) => setFirstTeamId(e.target.value)}
                        className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/85 px-3 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                      >
                        <option value="">Select 1st place...</option>
                        {eventTeamsSorted.map((t) => (
                          <option key={t.teamId} value={t.teamId}>
                            {t.teamName} ({t.teamCode}) —{" "}
                            {t.averageTotalScore != null
                              ? `${t.averageTotalScore}/100 (${t.evaluationCount} evals)`
                              : "No evaluations"}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2 rounded-xl border border-[#8B5CF6]/45 bg-gradient-to-br from-[#8B5CF6]/16 to-[#1C2740] p-4">
                      <Label
                        htmlFor="winner-second"
                        className="flex items-center gap-1.5 text-[#DDD6FE]"
                      >
                        <Award className="h-3.5 w-3.5 text-[#A78BFA]" />
                        2nd Place Winner (Optional)
                      </Label>
                      <select
                        id="winner-second"
                        value={activeSecondId}
                        onChange={(e) => setSecondTeamId(e.target.value)}
                        className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/85 px-3 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                      >
                        <option value="">None</option>
                        {eventTeamsSorted.map((t) => (
                          <option key={t.teamId} value={t.teamId}>
                            {t.teamName} ({t.teamCode}) —{" "}
                            {t.averageTotalScore != null
                              ? `${t.averageTotalScore}/100 (${t.evaluationCount} evals)`
                              : "No evaluations"}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2 rounded-xl border border-[#22D3EE]/40 bg-gradient-to-br from-[#22D3EE]/14 to-[#1C2740] p-4">
                      <Label
                        htmlFor="winner-third"
                        className="flex items-center gap-1.5 text-[#A5F3FC]"
                      >
                        <Award className="h-3.5 w-3.5 text-[#22D3EE]" />
                        3rd Place Winner (Optional)
                      </Label>
                      <select
                        id="winner-third"
                        value={activeThirdId}
                        onChange={(e) => setThirdTeamId(e.target.value)}
                        className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/85 px-3 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                      >
                        <option value="">None</option>
                        {eventTeamsSorted.map((t) => (
                          <option key={t.teamId} value={t.teamId}>
                            {t.teamName} ({t.teamCode}) —{" "}
                            {t.averageTotalScore != null
                              ? `${t.averageTotalScore}/100 (${t.evaluationCount} evals)`
                              : "No evaluations"}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {hasDuplicatePodiumSelection && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-3.5 py-2.5 text-xs font-medium text-[#FECDD3]">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#FB7185]" />
                      <span>
                        Each rank must select a different team before saving.
                      </span>
                    </div>
                  )}

                  {!hasDuplicatePodiumSelection &&
                    hasUnevaluatedWinnerSelected && (
                      <div className="flex items-center gap-2 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/12 px-3.5 py-2.5 text-xs font-medium text-[#FDE68A]">
                        <AlertCircle className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                        <span>
                          Note: One or more selected teams currently have 0
                          submitted evaluations.
                        </span>
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2B3852] pt-4">
                    <div>
                      {savedPodiumForEvent.hasSaved &&
                        (confirmClear ? (
                          <div className="inline-flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isPending}
                              onClick={handleClearWinners}
                            >
                              Confirm Clear
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isPending}
                              onClick={() => setConfirmClear(false)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => setConfirmClear(true)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Clear Event Winners
                          </Button>
                        ))}
                    </div>

                    <Button
                      type="submit"
                      disabled={
                        isPending ||
                        !activeFirstId ||
                        hasDuplicatePodiumSelection
                      }
                    >
                      <Save className="h-4 w-4" />
                      {isPending
                        ? "Saving..."
                        : savedPodiumForEvent.hasSaved
                        ? "Update Winners"
                        : "Save Winners"}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Standings */}
          <Card>
            <CardHeader className="border-b border-[#2B3852]">
              <CardTitle>
                Event Score Comparison &amp; Standings ({eventTeamsSorted.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {eventTeamsSorted.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#A1AEC2]">
                  No active teams registered for this event yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {eventTeamsSorted.map((team, idx) => {
                    const savedRow = savedByEventAndTeam.get(
                      `${effectiveEventId}:${team.teamId}`
                    );
                    const isExpanded = expandedTeamIds.has(team.teamId);

                    return (
                      <div
                        key={team.teamId}
                        className="space-y-3 rounded-xl border border-[#2B3852] bg-[#1C2740]/70 p-4 transition-colors hover:border-[#3F5378] hover:bg-[#1C2740]"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-[#2B3852] bg-[#0B1020] px-1.5 font-mono text-xs font-semibold text-[#CBD5E1]">
                                {team.averageTotalScore != null
                                  ? `#${idx + 1}`
                                  : "—"}
                              </span>
                              <p className="font-bold text-[#F8FAFC]">
                                {team.teamName}
                              </p>
                              <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                                {team.teamCode}
                              </span>
                              {savedRow?.rank != null && (
                                <Badge
                                  label={
                                    RANK_LABELS[savedRow.rank] ??
                                    `Rank #${savedRow.rank}`
                                  }
                                  variant={
                                    RANK_BADGE_VARIANT[savedRow.rank] ?? "blue"
                                  }
                                />
                              )}
                            </div>

                            <p className="text-xs text-[#A1AEC2]">
                              Project:{" "}
                              <strong className="font-semibold text-[#F8FAFC]">
                                {team.projectTitle || "No project title set"}
                              </strong>{" "}
                              · Evaluations: {team.evaluationCount}{" "}
                              {team.evaluationCount === 1
                                ? "submission"
                                : "submissions"}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="rounded-xl border border-[#8B5CF6]/35 bg-[#151D31] px-3.5 py-1.5 text-right">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                                Average Score
                              </p>
                              <p className="text-lg font-bold tabular-nums text-[#C4B5FD]">
                                {team.averageTotalScore != null
                                  ? `${team.averageTotalScore}/100`
                                  : "No scores"}
                              </p>
                            </div>

                            {team.evaluationCount > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => toggleExpanded(team.teamId)}
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    Hide Breakdown
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-3.5 w-3.5" />
                                    Breakdown
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </div>

                        {isExpanded && team.evaluationCount > 0 && (
                          <div className="es-dropdown-in overflow-x-auto rounded-xl border border-[#2B3852] bg-[#0B1020]/70 p-3.5">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-[#2B3852] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                                  <th className="py-2 pr-3">Judge</th>
                                  <th className="py-2 pr-3">Innov</th>
                                  <th className="py-2 pr-3">Exec</th>
                                  <th className="py-2 pr-3">Pres</th>
                                  <th className="py-2 pr-3">Impact</th>
                                  <th className="py-2 pr-3">Total</th>
                                  <th className="py-2">Feedback</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#2B3852]/70">
                                {team.evaluations.map((ev) => (
                                  <tr
                                    key={ev.evaluationId}
                                    className="align-top text-[#F8FAFC]"
                                  >
                                    <td className="py-2.5 pr-3 font-semibold">
                                      {ev.judgeName}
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
                                    <td className="py-2.5 text-[#CBD5E1]">
                                      {ev.comments?.trim()
                                        ? ev.comments
                                        : "No feedback provided"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recorded Winners Across Events */}
          <Card>
            <CardHeader className="border-b border-[#2B3852]">
              <CardTitle>
                Recorded Winners Across Events ({recordedResults.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {recordedResults.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#A1AEC2]">
                  No winners recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                        <th className="py-3 pr-4">Place</th>
                        <th className="py-3 pr-4">Event</th>
                        <th className="py-3 pr-4">Team</th>
                        <th className="py-3 pr-4">Project Title</th>
                        <th className="py-3 pr-4">Avg Score</th>
                        <th className="py-3">Recorded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B3852]/70">
                      {recordedResults.map((row) => (
                        <tr
                          key={row.id}
                          className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                        >
                          <td className="py-3.5 pr-4">
                            {row.rank != null ? (
                              <Badge
                                label={
                                  RANK_LABELS[row.rank] ?? `#${row.rank}`
                                }
                                variant={RANK_BADGE_VARIANT[row.rank] ?? "blue"}
                              />
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-3.5 pr-4 text-[#CBD5E1]">
                            {row.eventName}
                          </td>
                          <td className="py-3.5 pr-4 font-semibold">
                            {row.teamName}{" "}
                            <span className="ml-1 rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                              {row.teamCode}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 text-[#CBD5E1]">
                            {row.projectTitle || "No project title"}
                          </td>
                          <td className="py-3.5 pr-4 font-bold tabular-nums text-[#22D3EE]">
                            {row.averageScore != null
                              ? `${row.averageScore}/100`
                              : "No scores"}
                          </td>
                          <td className="py-3.5 text-xs tabular-nums text-[#A1AEC2]">
                            {new Date(row.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
