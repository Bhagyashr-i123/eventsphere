"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  ClipboardCheck,
  Gavel,
  Link2,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  assignJudgeToTeamAction,
  createJudgeAccountAction,
  removeJudgeAssignmentAction,
} from "@/app/actions/admin-judges";
import type { Database } from "@/types/database.types";

type EventOption = Pick<
  Database["public"]["Tables"]["events"]["Row"],
  "id" | "name" | "status"
>;
type TeamOption = Pick<
  Database["public"]["Tables"]["teams"]["Row"],
  "id" | "event_id" | "name" | "code" | "status"
>;

export interface JudgeAccountSummary {
  id: string;
  fullName: string | null;
  email: string;
  eventsAssigned: number;
  teamsAssigned: number;
  evaluationsDone: number;
}

export interface JudgeEventProgressSummary {
  judgeId: string;
  judgeLabel: string;
  eventId: string;
  eventName: string;
  assignedTeams: number;
  evaluatedTeams: number;
}

export interface DetailedAssignmentRow {
  judgeId: string;
  judgeLabel: string;
  judgeEmail: string;
  teamId: string;
  teamName: string;
  teamCode: string;
  eventId: string;
  eventName: string;
  assignedAt: string;
  isEvaluated: boolean;
}

interface JudgesManagerProps {
  judges: JudgeAccountSummary[];
  events: EventOption[];
  teams: TeamOption[];
  assignmentSummaries: JudgeEventProgressSummary[];
  detailedAssignments: DetailedAssignmentRow[];
  totalEvaluations: number;
  canManageAccounts?: boolean;
}

const EMPTY_JUDGE_FORM = {
  full_name: "",
  email: "",
  password: "",
  confirm_password: "",
};

export default function JudgesManager({
  judges,
  events,
  teams,
  assignmentSummaries,
  detailedAssignments,
  totalEvaluations,
  canManageAccounts = false,
}: JudgesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedEventId, setSelectedEventId] = useState<string>(
    events[0]?.id ?? ""
  );
  const [selectedJudgeId, setSelectedJudgeId] = useState<string>(
    judges[0]?.id ?? ""
  );
  const initialEventTeams = teams.filter(
    (t) => t.event_id === (events[0]?.id ?? "") && t.status !== "disqualified"
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    initialEventTeams[0]?.id ?? ""
  );

  const [rosterEventFilter, setRosterEventFilter] = useState<string>("all");
  const [confirmUnassignKey, setConfirmUnassignKey] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);

  const [isAddJudgeOpen, setIsAddJudgeOpen] = useState(false);
  const [judgeForm, setJudgeForm] = useState(EMPTY_JUDGE_FORM);
  const [addJudgeError, setAddJudgeError] = useState<string | null>(null);

  const effectiveEventId = events.some((e) => e.id === selectedEventId)
    ? selectedEventId
    : events[0]?.id ?? "";

  const teamsForSelectedEvent = useMemo(
    () =>
      teams.filter(
        (t) => t.event_id === effectiveEventId && t.status !== "disqualified"
      ),
    [teams, effectiveEventId]
  );

  const effectiveTeamId = teamsForSelectedEvent.some(
    (t) => t.id === selectedTeamId
  )
    ? selectedTeamId
    : teamsForSelectedEvent[0]?.id ?? "";

  const effectiveJudgeId = judges.some((j) => j.id === selectedJudgeId)
    ? selectedJudgeId
    : judges[0]?.id ?? "";

  const existingAssignmentKeys = useMemo(
    () =>
      new Set(detailedAssignments.map((row) => `${row.judgeId}:${row.teamId}`)),
    [detailedAssignments]
  );

  const isDuplicateSelection =
    Boolean(effectiveJudgeId && effectiveTeamId) &&
    existingAssignmentKeys.has(`${effectiveJudgeId}:${effectiveTeamId}`);

  const filteredDetailedAssignments = useMemo(() => {
    if (rosterEventFilter === "all") return detailedAssignments;
    return detailedAssignments.filter(
      (row) => row.eventId === rosterEventFilter
    );
  }, [detailedAssignments, rosterEventFilter]);

  function handleEventChange(nextEventId: string) {
    setSelectedEventId(nextEventId);
    const nextTeams = teams.filter(
      (t) => t.event_id === nextEventId && t.status !== "disqualified"
    );
    setSelectedTeamId(nextTeams[0]?.id ?? "");
  }

  function handleAssign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    setAssignError(null);

    if (!effectiveEventId || !effectiveTeamId || !effectiveJudgeId) {
      const msg = "Select an event, team, and judge before assigning.";
      setAssignError(msg);
      setFeedback({ type: "error", text: msg });
      return;
    }

    startTransition(async () => {
      try {
        const result = await assignJudgeToTeamAction({
          event_id: effectiveEventId,
          team_id: effectiveTeamId,
          judge_id: effectiveJudgeId,
        });

        if (!result.ok) {
          setAssignError(result.error);
          setFeedback({ type: "error", text: result.error });
          return;
        }

        setAssignError(null);
        setFeedback({ type: "success", text: result.message });
        router.refresh();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Assignment request failed. Refresh the page and try again.";
        setAssignError(msg);
        setFeedback({ type: "error", text: msg });
      }
    });
  }

  function openAddJudgeModal() {
    setJudgeForm(EMPTY_JUDGE_FORM);
    setAddJudgeError(null);
    setIsAddJudgeOpen(true);
  }

  function closeAddJudgeModal() {
    setIsAddJudgeOpen(false);
    setJudgeForm(EMPTY_JUDGE_FORM);
    setAddJudgeError(null);
  }

  function handleCreateJudge(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddJudgeError(null);
    setFeedback(null);

    const trimmedName = judgeForm.full_name.trim();
    const trimmedEmail = judgeForm.email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setAddJudgeError("Judge full name must be at least 2 characters.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAddJudgeError("Please enter a valid email address.");
      return;
    }
    if (judgeForm.password.length < 8) {
      setAddJudgeError("Temporary password must be at least 8 characters.");
      return;
    }
    if (!/[A-Za-z]/.test(judgeForm.password) || !/\d/.test(judgeForm.password)) {
      setAddJudgeError(
        "Temporary password must include at least one letter and one number."
      );
      return;
    }
    if (judgeForm.password !== judgeForm.confirm_password) {
      setAddJudgeError("Temporary password and confirmation do not match.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createJudgeAccountAction({
          full_name: trimmedName,
          email: trimmedEmail,
          password: judgeForm.password,
          confirm_password: judgeForm.confirm_password,
        });

        if (!result.ok) {
          setAddJudgeError(result.error);
          return;
        }

        if (result.data?.id) {
          setSelectedJudgeId(result.data.id);
        }
        setFeedback({ type: "success", text: result.message });
        closeAddJudgeModal();
        router.refresh();
      } catch (err) {
        setAddJudgeError(
          err instanceof Error
            ? err.message
            : "Request failed while creating judge account. Refresh and retry."
        );
      }
    });
  }

  function handleUnassign(judgeId: string, teamId: string) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await removeJudgeAssignmentAction({
          judge_id: judgeId,
          team_id: teamId,
        });

        if (!result.ok) {
          setFeedback({ type: "error", text: result.error });
          setConfirmUnassignKey(null);
          return;
        }

        setFeedback({ type: "success", text: result.message });
        setConfirmUnassignKey(null);
        router.refresh();
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Request failed while removing assignment. Refresh and retry.",
        });
        setConfirmUnassignKey(null);
      }
    });
  }

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Judges</h1>
          <p className="mt-1 text-sm text-[#A1AEC2]">
            Registered judge accounts and team assignment management from Supabase.
          </p>
        </div>

        {canManageAccounts && (
          <Button onClick={openAddJudgeModal} disabled={isPending}>
            <UserPlus className="h-4 w-4" />
            Add Judge
          </Button>
        )}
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

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                Registered Judges
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#F8FAFC]">
                {judges.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/16 text-[#FDE68A]">
              <Gavel className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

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
                Assigned Team Slots
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#C4B5FD]">
                {detailedAssignments.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/18 text-[#C4B5FD]">
              <Users className="h-5 w-5" />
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
                Evaluations Submitted
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#34D399]">
                {totalEvaluations}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#34D399]/40 bg-[#34D399]/18 text-[#6EE7B7]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assign Judge */}
      <Card className="border-[#8B5CF6]/35">
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-[#22D3EE]" />
            Assign Judge to Team
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          {events.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-[#2B3852] bg-[#0B1020]/50 p-5 sm:flex-row sm:items-center">
              <p className="text-sm text-[#A1AEC2]">
                No events created yet. Create an event and teams before
                assigning judges.
              </p>
              <Link href="/admin/events">
                <Button size="sm">Go to Events</Button>
              </Link>
            </div>
          ) : judges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2B3852] bg-[#0B1020]/50 p-5 text-sm text-[#A1AEC2]">
              No judge accounts registered yet. Judges must exist in{" "}
              <span className="font-mono font-semibold text-[#F8FAFC]">
                profiles
              </span>{" "}
              with role{" "}
              <span className="font-mono font-semibold text-[#C4B5FD]">
                judge
              </span>{" "}
              before assigning teams.
            </div>
          ) : (
            <form onSubmit={handleAssign} className="space-y-4">
              {assignError && (
                <div className="rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-4 py-3 text-sm text-[#FECDD3]">
                  {assignError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="assign-event">Event *</Label>
                  <select
                    id="assign-event"
                    value={effectiveEventId}
                    onChange={(e) => handleEventChange(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name} ({ev.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assign-team">Team (Selected Event) *</Label>
                  <select
                    id="assign-team"
                    value={effectiveTeamId}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    disabled={teamsForSelectedEvent.length === 0}
                    className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35 disabled:bg-[#080D19] disabled:opacity-60"
                  >
                    {teamsForSelectedEvent.length === 0 ? (
                      <option value="">No eligible teams in this event</option>
                    ) : (
                      teamsForSelectedEvent.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name} ({team.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assign-judge">Judge *</Label>
                  <select
                    id="assign-judge"
                    value={effectiveJudgeId}
                    onChange={(e) => setSelectedJudgeId(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                  >
                    {judges.map((judge) => (
                      <option key={judge.id} value={judge.id}>
                        {judge.fullName
                          ? `${judge.fullName} (${judge.email})`
                          : judge.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-[#A1AEC2]">
                  {teamsForSelectedEvent.length === 0 ? (
                    <span>
                      No active teams available for the selected event.{" "}
                      <Link
                        href={`/admin/teams?eventId=${effectiveEventId}`}
                        className="font-semibold text-[#22D3EE] hover:underline"
                      >
                        Add a team first
                      </Link>
                      .
                    </span>
                  ) : isDuplicateSelection ? (
                    <span className="font-medium text-[#FBBF24]">
                      This judge is already assigned to the selected team.
                    </span>
                  ) : (
                    <span>
                      Only teams assigned here will appear on that judge&apos;s
                      dashboard.
                    </span>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={
                    isPending ||
                    teamsForSelectedEvent.length === 0 ||
                    !effectiveTeamId ||
                    !effectiveJudgeId ||
                    isDuplicateSelection
                  }
                >
                  {isPending ? "Assigning..." : "Assign Judge"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Assigned Teams Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-[#2B3852] sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>
            Assigned Teams ({filteredDetailedAssignments.length})
          </CardTitle>

          {events.length > 0 && (
            <select
              aria-label="Filter assignments by event"
              value={rosterEventFilter}
              onChange={(e) => setRosterEventFilter(e.target.value)}
              className="h-9 rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
            >
              <option value="all">
                All Events ({detailedAssignments.length})
              </option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
        </CardHeader>
        <CardContent className="pt-4">
          {filteredDetailedAssignments.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#A1AEC2]">
              No judge assignments created yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Judge</th>
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Team</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Assigned</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {filteredDetailedAssignments.map((row) => {
                    const rowKey = `${row.judgeId}:${row.teamId}`;
                    return (
                      <tr
                        key={rowKey}
                        className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                      >
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold">{row.judgeLabel}</p>
                          <p className="text-xs text-[#A1AEC2]">
                            {row.judgeEmail}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 text-[#CBD5E1]">
                          {row.eventName}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-semibold">{row.teamName}</span>{" "}
                          <span className="ml-1 rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                            {row.teamCode}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <Badge
                            label={row.isEvaluated ? "Evaluated" : "Pending"}
                            variant={row.isEvaluated ? "green" : "orange"}
                          />
                        </td>
                        <td className="py-3.5 pr-4 text-xs tabular-nums text-[#A1AEC2]">
                          {new Date(row.assignedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 text-right">
                          {row.isEvaluated ? (
                            <span className="text-xs font-medium text-[#A1AEC2]">
                              Locked (evaluated)
                            </span>
                          ) : confirmUnassignKey === rowKey ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() =>
                                  handleUnassign(row.judgeId, row.teamId)
                                }
                              >
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isPending}
                                onClick={() => setConfirmUnassignKey(null)}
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
                              onClick={() => setConfirmUnassignKey(rowKey)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Unassign
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Registered Judge Accounts */}
      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle>Judge Accounts</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {judges.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#A1AEC2]">
              No judge accounts registered yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 pr-4">Email</th>
                    <th className="py-3 pr-4">Events Assigned</th>
                    <th className="py-3 pr-4">Teams Assigned</th>
                    <th className="py-3">Evaluations Done</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {judges.map((judge) => (
                    <tr
                      key={judge.id}
                      className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                    >
                      <td className="py-3.5 pr-4 font-semibold">
                        {judge.fullName || "Unnamed Judge"}
                      </td>
                      <td className="py-3.5 pr-4 text-[#A1AEC2]">
                        {judge.email}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge
                          label={`${judge.eventsAssigned}`}
                          variant="violet"
                        />
                      </td>
                      <td className="py-3.5 pr-4 font-medium tabular-nums">
                        {judge.teamsAssigned}
                      </td>
                      <td className="py-3.5">
                        <Badge
                          label={`${judge.evaluationsDone}`}
                          variant="green"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assignment Progress */}
      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle>Assignment Progress Summary</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {assignmentSummaries.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#A1AEC2]">
              No judge assignments created yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Judge</th>
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Assigned Teams</th>
                    <th className="py-3">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {assignmentSummaries.map((row) => {
                    const pct =
                      row.assignedTeams > 0
                        ? Math.round(
                            (row.evaluatedTeams / row.assignedTeams) * 100
                          )
                        : 0;
                    return (
                      <tr
                        key={`${row.judgeId}:${row.eventId}`}
                        className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                      >
                        <td className="py-3.5 pr-4 font-semibold">
                          {row.judgeLabel}
                        </td>
                        <td className="py-3.5 pr-4 text-[#CBD5E1]">
                          {row.eventName}
                        </td>
                        <td className="py-3.5 pr-4 font-medium tabular-nums">
                          {row.assignedTeams}
                        </td>
                        <td className="py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 w-28 overflow-hidden rounded-full bg-[#0B1020]">
                              <div
                                className="es-bar-grow h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium tabular-nums text-[#A1AEC2]">
                              {row.evaluatedTeams}/{row.assignedTeams}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {canManageAccounts && isAddJudgeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Add judge account"
        >
          <Card className="es-modal-in w-full max-w-lg border-[#2B3852] bg-[#1C2740] shadow-[0_24px_64px_rgba(4,7,17,0.85)]">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[#2B3852] pb-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserPlus className="h-5 w-5 text-[#22D3EE]" />
                  Add Judge Account
                </CardTitle>
                <p className="mt-1 text-xs text-[#A1AEC2]">
                  Creates an authenticated user with fixed{" "}
                  <span className="font-mono font-semibold text-[#C4B5FD]">
                    judge
                  </span>{" "}
                  role.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeAddJudgeModal}
                disabled={isPending}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <CardContent className="pt-5">
              {addJudgeError && (
                <div className="mb-4 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-4 py-3 text-sm text-[#FECDD3]">
                  {addJudgeError}
                </div>
              )}

              <form onSubmit={handleCreateJudge} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="judge-full-name">Judge Full Name *</Label>
                  <Input
                    id="judge-full-name"
                    required
                    autoComplete="off"
                    placeholder="Enter judge full name"
                    value={judgeForm.full_name}
                    onChange={(e) =>
                      setJudgeForm((prev) => ({
                        ...prev,
                        full_name: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="judge-email">Email Address *</Label>
                  <Input
                    id="judge-email"
                    type="email"
                    required
                    autoComplete="off"
                    placeholder="Enter judge email address"
                    value={judgeForm.email}
                    onChange={(e) =>
                      setJudgeForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="judge-password">Temporary Password *</Label>
                  <Input
                    id="judge-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="Enter temporary password"
                    value={judgeForm.password}
                    onChange={(e) =>
                      setJudgeForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                  />
                  <p className="text-xs text-[#A1AEC2]">
                    Minimum 8 characters with at least one letter and one
                    number.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="judge-confirm-password">
                    Confirm Password *
                  </Label>
                  <Input
                    id="judge-confirm-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="Confirm temporary password"
                    value={judgeForm.confirm_password}
                    onChange={(e) =>
                      setJudgeForm((prev) => ({
                        ...prev,
                        confirm_password: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[#2B3852] pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeAddJudgeModal}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Creating Judge..." : "Create Judge Account"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
