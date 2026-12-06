"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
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
  2: "blue",
  3: "violet",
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
    <div className="space-y-6 text-[#F0F4FF]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Results &amp; Winners</h1>
          <p className="mt-1 text-sm text-[#8192A2]">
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
              className="flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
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

      <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          Results and winners are strictly internal to Super Admins. Winners are
          never declared automatically or published publicly.
        </span>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/40 bg-red-500/10 text-red-200"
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
            <Trophy className="mx-auto mb-3 h-8 w-8 text-[#8192A2]" />
            <p className="text-base font-medium text-[#F0F4FF]">
              No events created yet.
            </p>
            <p className="mt-1 text-sm text-[#8192A2]">
              Create an event, collect judge evaluations, and then select
              winners here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-[#3A8DFF]/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                Manual Winner Selection
              </CardTitle>
            </CardHeader>
            <CardContent>
              {eventTeamsSorted.length === 0 ? (
                <p className="py-4 text-sm text-[#8192A2]">
                  No eligible active teams in this event yet.
                </p>
              ) : (
                <form onSubmit={handleSaveWinners} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="winner-first">1st Place Winner *</Label>
                      <select
                        id="winner-first"
                        required
                        value={activeFirstId}
                        onChange={(e) => setFirstTeamId(e.target.value)}
                        className="flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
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

                    <div className="space-y-2">
                      <Label htmlFor="winner-second">
                        2nd Place Winner (Optional)
                      </Label>
                      <select
                        id="winner-second"
                        value={activeSecondId}
                        onChange={(e) => setSecondTeamId(e.target.value)}
                        className="flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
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

                    <div className="space-y-2">
                      <Label htmlFor="winner-third">
                        3rd Place Winner (Optional)
                      </Label>
                      <select
                        id="winner-third"
                        value={activeThirdId}
                        onChange={(e) => setThirdTeamId(e.target.value)}
                        className="flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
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
                    <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Each rank must select a different team before saving.
                      </span>
                    </div>
                  )}

                  {!hasDuplicatePodiumSelection &&
                    hasUnevaluatedWinnerSelected && (
                      <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>
                          Note: One or more selected teams currently have 0
                          submitted evaluations.
                        </span>
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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

          <Card>
            <CardHeader>
              <CardTitle>
                Event Score Comparison &amp; Standings ({eventTeamsSorted.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {eventTeamsSorted.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#8192A2]">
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
                        className="rounded-xl border border-[#1E2D4D] bg-[#0B1020]/50 p-4 space-y-3"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-[#8192A2]">
                                {team.averageTotalScore != null
                                  ? `#${idx + 1}`
                                  : "—"}
                              </span>
                              <p className="font-semibold text-[#F0F4FF]">
                                {team.teamName}
                              </p>
                              <span className="rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-2 py-0.5 font-mono text-xs text-[#3A8DFF]">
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

                            <p className="text-xs text-[#8192A2]">
                              Project:{" "}
                              <strong className="font-medium text-[#F0F4FF]">
                                {team.projectTitle || "No project title set"}
                              </strong>{" "}
                              · Evaluations: {team.evaluationCount}{" "}
                              {team.evaluationCount === 1
                                ? "submission"
                                : "submissions"}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right">
                              <p className="text-[11px] uppercase text-[#8192A2]">
                                Average Score
                              </p>
                              <p className="text-lg font-bold tabular-nums text-[#3A8DFF]">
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
                          <div className="overflow-x-auto rounded-lg border border-[#1E2D4D] bg-[#131B2E]/60 p-3">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-[#1E2D4D] uppercase text-[#8192A2]">
                                  <th className="py-2 pr-3">Judge</th>
                                  <th className="py-2 pr-3">Innov</th>
                                  <th className="py-2 pr-3">Exec</th>
                                  <th className="py-2 pr-3">Pres</th>
                                  <th className="py-2 pr-3">Impact</th>
                                  <th className="py-2 pr-3">Total</th>
                                  <th className="py-2">Feedback</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1E2D4D]">
                                {team.evaluations.map((ev) => (
                                  <tr
                                    key={ev.evaluationId}
                                    className="align-top text-[#F0F4FF]"
                                  >
                                    <td className="py-2 pr-3 font-medium">
                                      {ev.judgeName}
                                    </td>
                                    <td className="py-2 pr-3 text-[#3A8DFF]">
                                      {ev.scoreInnovation}/25
                                    </td>
                                    <td className="py-2 pr-3 text-[#8B5CF6]">
                                      {ev.scoreExecution}/25
                                    </td>
                                    <td className="py-2 pr-3 text-emerald-400">
                                      {ev.scorePresentation}/25
                                    </td>
                                    <td className="py-2 pr-3 text-amber-400">
                                      {ev.scoreImpact}/25
                                    </td>
                                    <td className="py-2 pr-3 font-bold">
                                      {ev.totalScore}/100
                                    </td>
                                    <td className="py-2 text-[#8192A2]">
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

          <Card>
            <CardHeader>
              <CardTitle>
                Recorded Winners Across Events ({recordedResults.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recordedResults.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#8192A2]">
                  No winners recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#1E2D4D] text-xs uppercase text-[#8192A2]">
                        <th className="py-3 pr-4">Place</th>
                        <th className="py-3 pr-4">Event</th>
                        <th className="py-3 pr-4">Team</th>
                        <th className="py-3 pr-4">Project Title</th>
                        <th className="py-3 pr-4">Avg Score</th>
                        <th className="py-3">Recorded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E2D4D]">
                      {recordedResults.map((row) => (
                        <tr key={row.id} className="text-[#F0F4FF]">
                          <td className="py-3 pr-4">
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
                          <td className="py-3 pr-4 text-[#8192A2]">
                            {row.eventName}
                          </td>
                          <td className="py-3 pr-4 font-medium">
                            {row.teamName}{" "}
                            <span className="ml-1 rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-1.5 py-0.5 font-mono text-xs text-[#3A8DFF]">
                              {row.teamCode}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-[#8192A2]">
                            {row.projectTitle || "No project title"}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-[#3A8DFF]">
                            {row.averageScore != null
                              ? `${row.averageScore}/100`
                              : "No scores"}
                          </td>
                          <td className="py-3 text-xs text-[#8192A2]">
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
