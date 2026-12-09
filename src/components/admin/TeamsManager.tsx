"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Archive,
  Building2,
  Edit3,
  ExternalLink,
  FolderKanban,
  Mail,
  Phone,
  Plus,
  Search,
  Sparkles,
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
  addParticipantAction,
  createTeamAction,
  deleteOrArchiveTeamAction,
  removeParticipantAction,
  updateParticipantAction,
  updateTeamAction,
} from "@/app/actions/admin-teams";
import type { Database } from "@/types/database.types";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type TeamRow = Database["public"]["Tables"]["teams"]["Row"];
type TeamStatus = TeamRow["status"];
type ParticipantRow = Database["public"]["Tables"]["participants"]["Row"];

export type EventOption = Pick<EventRow, "id" | "name" | "status" | "start_date">;

export interface TeamWithParticipants extends TeamRow {
  participants: ParticipantRow[];
}

interface TeamsManagerProps {
  events: EventOption[];
  initialTeams: TeamWithParticipants[];
  initialSelectedEventId?: string;
  schemaWarning?: string | null;
}

const MAX_PARTICIPANTS = 4;

const TEAM_STATUS_BADGE: Record<
  TeamStatus,
  { label: string; variant: "blue" | "green" | "violet" | "red" }
> = {
  registered: { label: "Registered", variant: "blue" },
  submitted: { label: "Submitted", variant: "violet" },
  evaluated: { label: "Evaluated", variant: "green" },
  disqualified: { label: "Disqualified", variant: "red" },
};

const ROLE_SUGGESTIONS = [
  "Team Leader",
  "Full-Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "UI/UX Designer",
  "ML / Data Engineer",
  "Presenter",
];

function generateTeamCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ES-${suffix}`;
}

export default function TeamsManager({
  events,
  initialTeams,
  initialSelectedEventId = "all",
  schemaWarning,
}: TeamsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const validInitialEvent =
    initialSelectedEventId !== "all" &&
    events.some((ev) => ev.id === initialSelectedEventId)
      ? initialSelectedEventId
      : "all";

  const [selectedEventFilter, setSelectedEventFilter] =
    useState<string>(validInitialEvent);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupByEvent, setGroupByEvent] = useState(true);

  const [isTeamFormOpen, setIsTeamFormOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamWithParticipants | null>(
    null
  );
  const [confirmDeleteTeamId, setConfirmDeleteTeamId] = useState<string | null>(
    null
  );

  const [managingTeamId, setManagingTeamId] = useState<string | null>(null);
  const [editingParticipant, setEditingParticipant] =
    useState<ParticipantRow | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [participantFeedback, setParticipantFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [teamForm, setTeamForm] = useState({
    event_id:
      validInitialEvent !== "all" ? validInitialEvent : events[0]?.id ?? "",
    name: "",
    code: "",
    leader_name: "",
    project_title: "",
    project_description: "",
    submission_url: "",
    status: "registered" as TeamStatus,
  });

  const [participantForm, setParticipantForm] = useState({
    name: "",
    usn: "",
    email: "",
    phone: "",
    department: "",
    role_in_team: "Member",
  });

  const eventMap = useMemo(() => {
    const map = new Map<string, EventOption>();
    for (const ev of events) {
      map.set(ev.id, ev);
    }
    return map;
  }, [events]);

  const managingTeam = useMemo(() => {
    if (!managingTeamId) return null;
    return initialTeams.find((t) => t.id === managingTeamId) ?? null;
  }, [initialTeams, managingTeamId]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialTeams.filter((team) => {
      if (
        selectedEventFilter !== "all" &&
        team.event_id !== selectedEventFilter
      ) {
        return false;
      }
      if (!q) return true;
      const matchesTeam =
        team.name.toLowerCase().includes(q) ||
        team.code.toLowerCase().includes(q) ||
        (team.leader_name ?? "").toLowerCase().includes(q) ||
        (team.project_title ?? "").toLowerCase().includes(q);
      if (matchesTeam) return true;
      return team.participants.some(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.usn ?? "").toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q)
      );
    });
  }, [initialTeams, selectedEventFilter, searchQuery]);

  const groupedTeams = useMemo(() => {
    const groups = new Map<
      string,
      { event: EventOption | null; teams: TeamWithParticipants[] }
    >();

    for (const team of filteredTeams) {
      const existing = groups.get(team.event_id);
      if (existing) {
        existing.teams.push(team);
      } else {
        groups.set(team.event_id, {
          event: eventMap.get(team.event_id) ?? null,
          teams: [team],
        });
      }
    }

    return Array.from(groups.entries()).map(([eventId, group]) => ({
      eventId,
      event: group.event,
      teams: group.teams,
    }));
  }, [filteredTeams, eventMap]);

  function openAddTeamForm() {
    setEditingTeam(null);
    setFeedback(null);
    setTeamForm({
      event_id:
        selectedEventFilter !== "all"
          ? selectedEventFilter
          : events[0]?.id ?? "",
      name: "",
      code: generateTeamCode(),
      leader_name: "",
      project_title: "",
      project_description: "",
      submission_url: "",
      status: "registered",
    });
    setIsTeamFormOpen(true);
  }

  function openEditTeamForm(team: TeamWithParticipants) {
    setEditingTeam(team);
    setFeedback(null);
    setTeamForm({
      event_id: team.event_id,
      name: team.name,
      code: team.code,
      leader_name: team.leader_name ?? "",
      project_title: team.project_title ?? "",
      project_description: team.project_description ?? "",
      submission_url: team.submission_url ?? "",
      status: team.status,
    });
    setIsTeamFormOpen(true);
  }

  function closeTeamForm() {
    setIsTeamFormOpen(false);
    setEditingTeam(null);
  }

  function openParticipantDrawer(team: TeamWithParticipants) {
    setManagingTeamId(team.id);
    setEditingParticipant(null);
    setParticipantFeedback(null);
    setParticipantForm({
      name: "",
      usn: "",
      email: "",
      phone: "",
      department: "",
      role_in_team:
        team.participants.length === 0 ? "Team Leader" : "Member",
    });
  }

  function closeParticipantDrawer() {
    setManagingTeamId(null);
    setEditingParticipant(null);
    setParticipantFeedback(null);
  }

  function startEditParticipant(participant: ParticipantRow) {
    setEditingParticipant(participant);
    setParticipantFeedback(null);
    setParticipantForm({
      name: participant.name,
      usn: participant.usn ?? "",
      email: participant.email,
      phone: participant.phone ?? "",
      department: participant.department ?? "",
      role_in_team: participant.role_in_team ?? "Member",
    });
  }

  function resetParticipantForm(teamCount: number) {
    setEditingParticipant(null);
    setParticipantForm({
      name: "",
      usn: "",
      email: "",
      phone: "",
      department: "",
      role_in_team: teamCount === 0 ? "Team Leader" : "Member",
    });
  }

  function handleTeamSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = editingTeam
        ? await updateTeamAction({ id: editingTeam.id, ...teamForm })
        : await createTeamAction(teamForm);

      if (!result.ok) {
        setFeedback({ type: "error", text: result.error });
        return;
      }

      setFeedback({ type: "success", text: result.message });
      closeTeamForm();
      router.refresh();
    });
  }

  function handleDeleteOrArchiveTeam(teamId: string) {
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteOrArchiveTeamAction(teamId);
      if (!result.ok) {
        setFeedback({ type: "error", text: result.error });
        setConfirmDeleteTeamId(null);
        return;
      }
      setFeedback({ type: "success", text: result.message });
      setConfirmDeleteTeamId(null);
      if (managingTeamId === teamId) {
        closeParticipantDrawer();
      }
      router.refresh();
    });
  }

  function handleParticipantSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!managingTeam) return;
    setParticipantFeedback(null);

    if (!editingParticipant && managingTeam.participants.length >= MAX_PARTICIPANTS) {
      setParticipantFeedback({
        type: "error",
        text: `A team can have at most ${MAX_PARTICIPANTS} participants.`,
      });
      return;
    }

    startTransition(async () => {
      const result = editingParticipant
        ? await updateParticipantAction({
            id: editingParticipant.id,
            team_id: managingTeam.id,
            ...participantForm,
          })
        : await addParticipantAction({
            team_id: managingTeam.id,
            ...participantForm,
          });

      if (!result.ok) {
        setParticipantFeedback({ type: "error", text: result.error });
        return;
      }

      setParticipantFeedback({ type: "success", text: result.message });
      const nextCount = editingParticipant
        ? managingTeam.participants.length
        : managingTeam.participants.length + 1;
      resetParticipantForm(nextCount);
      router.refresh();
    });
  }

  function handleRemoveParticipant(participantId: string, teamId: string) {
    setParticipantFeedback(null);
    startTransition(async () => {
      const result = await removeParticipantAction(participantId, teamId);
      if (!result.ok) {
        setParticipantFeedback({ type: "error", text: result.error });
        return;
      }
      setParticipantFeedback({ type: "success", text: result.message });
      if (editingParticipant?.id === participantId) {
        resetParticipantForm(
          Math.max(0, (managingTeam?.participants.length ?? 1) - 1)
        );
      }
      router.refresh();
    });
  }

  function renderTeamCard(team: TeamWithParticipants) {
    const badge = TEAM_STATUS_BADGE[team.status];
    const event = eventMap.get(team.event_id);
    const participantCount = team.participants.length;
    const isFull = participantCount >= MAX_PARTICIPANTS;

    return (
      <Card
        key={team.id}
        className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3F5378] hover:bg-[#19233B] hover:shadow-[0_14px_32px_rgba(4,7,17,0.52)]"
      >
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  {team.name}
                </h3>
                <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                  {team.code}
                </span>
                <Badge label={badge.label} variant={badge.variant} />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A1AEC2]">
                <span>
                  Leader:{" "}
                  <strong className="font-semibold text-[#F8FAFC]">
                    {team.leader_name}
                  </strong>
                </span>
                {!groupByEvent && event && (
                  <span>
                    Event:{" "}
                    <strong className="font-semibold text-[#F8FAFC]">
                      {event.name}
                    </strong>
                  </span>
                )}
              </div>
            </div>

            <Badge
              label={`${participantCount} / ${MAX_PARTICIPANTS} Members${
                isFull ? " (Full)" : ""
              }`}
              variant={isFull ? "orange" : "muted"}
            />
          </div>

          <div className="space-y-1.5 rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-[#F8FAFC]">
                <FolderKanban className="mr-1.5 inline h-4 w-4 text-[#22D3EE]" />
                {team.project_title || "No project title set"}
              </p>
              {team.submission_url && (
                <a
                  href={team.submission_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 text-xs font-semibold text-[#67E8F9] hover:bg-[#22D3EE]/20"
                >
                  Submission
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
              {team.project_description || "No project description provided."}
            </p>
          </div>

          {participantCount > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {team.participants.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B3852] bg-[#0B1020]/70 px-2.5 py-1 text-xs text-[#F8FAFC]"
                >
                  <span className="font-semibold">{p.name}</span>
                  {p.usn && (
                    <span className="font-mono text-[11px] text-[#A1AEC2]">
                      ({p.usn})
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3852] pt-3.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => openParticipantDrawer(team)}
            >
              <Users className="h-3.5 w-3.5 text-[#22D3EE]" />
              Manage Participants ({participantCount}/{MAX_PARTICIPANTS})
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => openEditTeamForm(team)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Team
              </Button>

              {confirmDeleteTeamId === team.id ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => handleDeleteOrArchiveTeam(team.id)}
                  >
                    Confirm
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => setConfirmDeleteTeamId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmDeleteTeamId(team.id)}
                >
                  <Archive className="h-3.5 w-3.5" />
                  Delete / Archive
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Teams &amp; Participants
          </h1>
          <p className="mt-1 text-sm text-[#A1AEC2]">
            Register teams, assign unique team codes, attach project submissions,
            and manage up to 4 participants per team.
          </p>
        </div>

        <Button
          onClick={openAddTeamForm}
          disabled={isPending || events.length === 0}
        >
          <Plus className="h-4 w-4" />
          Add Team
        </Button>
      </div>

      {schemaWarning && (
        <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/12 px-4 py-3 text-sm text-[#FDE68A]">
          {schemaWarning}
        </div>
      )}

      {events.length === 0 && (
        <Card className="border-[#FBBF24]/40">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-[#F8FAFC]">
                No events exist yet.
              </p>
              <p className="text-sm text-[#A1AEC2]">
                Create an event first before registering teams and participants.
              </p>
            </div>
            <Link href="/admin/events">
              <Button size="sm">Go to Events</Button>
            </Link>
          </CardContent>
        </Card>
      )}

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

      {isTeamFormOpen && (
        <Card className="es-modal-in border-[#8B5CF6]/45 bg-[#1C2740]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#2B3852] pb-4">
            <CardTitle>
              {editingTeam ? `Edit Team: ${editingTeam.name}` : "Add New Team"}
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={closeTeamForm}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleTeamSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="team-event">Event *</Label>
                  <select
                    id="team-event"
                    required
                    value={teamForm.event_id}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        event_id: e.target.value,
                      }))
                    }
                    className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                  >
                    <option value="" disabled>
                      Select an event...
                    </option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name} ({ev.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-status">Team Status *</Label>
                  <select
                    id="team-status"
                    value={teamForm.status}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        status: e.target.value as TeamStatus,
                      }))
                    }
                    className="flex h-10 w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                  >
                    <option value="registered">Registered</option>
                    <option value="submitted">Submitted</option>
                    <option value="evaluated">Evaluated</option>
                    <option value="disqualified">Disqualified</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-name">Team Name *</Label>
                  <Input
                    id="team-name"
                    required
                    placeholder="Enter team name"
                    value={teamForm.name}
                    onChange={(e) =>
                      setTeamForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-code">Unique Team Code *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="team-code"
                      required
                      placeholder="Enter unique team code"
                      className="font-mono uppercase"
                      value={teamForm.code}
                      onChange={(e) =>
                        setTeamForm((prev) => ({
                          ...prev,
                          code: e.target.value.toUpperCase(),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setTeamForm((prev) => ({
                          ...prev,
                          code: generateTeamCode(),
                        }))
                      }
                      title="Generate random unique code"
                    >
                      <Sparkles className="h-4 w-4 text-[#22D3EE]" />
                      Generate
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-leader">Leader Name *</Label>
                  <Input
                    id="team-leader"
                    required
                    placeholder="Enter team leader name"
                    value={teamForm.leader_name}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        leader_name: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-project-title">Project Title</Label>
                  <Input
                    id="team-project-title"
                    placeholder="Enter project title"
                    value={teamForm.project_title}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        project_title: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="team-submission-url">Submission URL</Label>
                  <Input
                    id="team-submission-url"
                    type="url"
                    placeholder="https://..."
                    value={teamForm.submission_url}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        submission_url: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="team-project-desc">Project Description</Label>
                  <textarea
                    id="team-project-desc"
                    rows={3}
                    placeholder="Problem statement, architecture, and key deliverables..."
                    value={teamForm.project_description}
                    onChange={(e) =>
                      setTeamForm((prev) => ({
                        ...prev,
                        project_description: e.target.value,
                      }))
                    }
                    className="flex w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#A1AEC2]/60 focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#2B3852] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeTeamForm}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending
                    ? "Saving..."
                    : editingTeam
                    ? "Save Team"
                    : "Create Team"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2B3852] bg-[#151D31] p-4 shadow-[0_8px_24px_rgba(4,7,17,0.35)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1AEC2]" />
            <Input
              placeholder="Search team name, code, leader, project, or USN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <select
            aria-label="Filter teams by event"
            value={selectedEventFilter}
            onChange={(e) => setSelectedEventFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
          >
            <option value="all">All Events ({initialTeams.length} teams)</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={groupByEvent ? "default" : "outline"}
            onClick={() => setGroupByEvent(true)}
          >
            Group by Event
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!groupByEvent ? "default" : "outline"}
            onClick={() => setGroupByEvent(false)}
          >
            Flat List
          </Button>
        </div>
      </div>

      {filteredTeams.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2B3852] bg-[#1C2740] text-[#22D3EE]">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold text-[#F8FAFC]">
              {initialTeams.length === 0
                ? "No teams registered yet."
                : "No teams match your current filter."}
            </p>
            <p className="mt-1 text-sm text-[#A1AEC2]">
              {initialTeams.length === 0
                ? "Click Add Team to register a team and assign a unique code."
                : "Try selecting another event or clearing the search bar."}
            </p>
            {initialTeams.length === 0 && events.length > 0 && (
              <div className="mt-4">
                <Button onClick={openAddTeamForm} disabled={isPending}>
                  <Plus className="h-4 w-4" />
                  Add Team
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : groupByEvent ? (
        <div className="space-y-8">
          {groupedTeams.map(({ eventId, event, teams }) => (
            <section key={eventId} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3852] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
                    {event?.name ?? "Unassigned Event"}
                  </h2>
                  {event && (
                    <Badge label={event.status.toUpperCase()} variant="blue" />
                  )}
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#A1AEC2]">
                  {teams.length} {teams.length === 1 ? "team" : "teams"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {teams.map(renderTeamCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredTeams.map(renderTeamCard)}
        </div>
      )}

      {managingTeam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage participants for ${managingTeam.name}`}
        >
          <div className="es-modal-in max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#2B3852] bg-[#1C2740] p-6 shadow-[0_24px_64px_rgba(4,7,17,0.85)]">
            <div className="flex items-start justify-between gap-4 border-b border-[#2B3852] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#F8FAFC]">
                    {managingTeam.name}
                  </h2>
                  <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                    {managingTeam.code}
                  </span>
                  <Badge
                    label={`${managingTeam.participants.length} / ${MAX_PARTICIPANTS} Participants`}
                    variant={
                      managingTeam.participants.length >= MAX_PARTICIPANTS
                        ? "orange"
                        : "green"
                    }
                  />
                </div>
                <p className="mt-1 text-xs text-[#A1AEC2]">
                  Event:{" "}
                  {eventMap.get(managingTeam.event_id)?.name ?? "Unknown"} ·
                  Maximum 4 participants enforced per team
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={closeParticipantDrawer}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {participantFeedback && (
              <div
                className={`mt-4 flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
                  participantFeedback.type === "success"
                    ? "border-[#34D399]/40 bg-[#34D399]/14 text-[#A7F3D0]"
                    : "border-[#FB7185]/45 bg-[#FB7185]/14 text-[#FECDD3]"
                }`}
              >
                <span>{participantFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setParticipantFeedback(null)}
                  className="ml-4 cursor-pointer opacity-75 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                Current Roster ({managingTeam.participants.length}/
                {MAX_PARTICIPANTS})
              </h3>

              {managingTeam.participants.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2B3852] bg-[#151D31] p-5 text-center text-sm text-[#A1AEC2]">
                  No participants added yet. Add up to {MAX_PARTICIPANTS}{" "}
                  participants below.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {managingTeam.participants.map((p) => (
                    <div
                      key={p.id}
                      className="space-y-2 rounded-xl border border-[#2B3852] bg-[#151D31] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#F8FAFC]">
                            {p.name}
                          </p>
                          <p className="font-mono text-xs font-medium text-[#22D3EE]">
                            USN: {p.usn || "—"}
                          </p>
                        </div>
                        <Badge
                          label={p.role_in_team || "Member"}
                          variant="violet"
                        />
                      </div>

                      <div className="space-y-1 text-xs text-[#CBD5E1]">
                        <p className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#A1AEC2]" />
                          <span>{p.department || "No department"}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#A1AEC2]" />
                          <span className="truncate">{p.email}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#A1AEC2]" />
                          <span>{p.phone || "No phone"}</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-[#2B3852] pt-2.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => startEditParticipant(p)}
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() =>
                            handleRemoveParticipant(p.id, managingTeam.id)
                          }
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-[#2B3852] pt-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
                  <UserPlus className="h-4 w-4 text-[#22D3EE]" />
                  {editingParticipant
                    ? `Edit Participant: ${editingParticipant.name}`
                    : "Add Participant"}
                </h3>
                {editingParticipant && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      resetParticipantForm(managingTeam.participants.length)
                    }
                  >
                    Cancel Edit
                  </Button>
                )}
              </div>

              {!editingParticipant &&
              managingTeam.participants.length >= MAX_PARTICIPANTS ? (
                <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/12 p-4 text-sm text-[#FDE68A]">
                  This team has reached the maximum of {MAX_PARTICIPANTS}{" "}
                  participants. Remove an existing participant or click{" "}
                  <strong>Edit</strong> on a card above to update details.
                </div>
              ) : (
                <form onSubmit={handleParticipantSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="part-name">Full Name *</Label>
                      <Input
                        id="part-name"
                        required
                        placeholder="Enter participant full name"
                        value={participantForm.name}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="part-usn">USN / College ID *</Label>
                      <Input
                        id="part-usn"
                        required
                        placeholder="Enter USN or college ID"
                        className="font-mono uppercase"
                        value={participantForm.usn}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            usn: e.target.value.toUpperCase(),
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="part-email">Email *</Label>
                      <Input
                        id="part-email"
                        type="email"
                        required
                        placeholder="Enter email address"
                        value={participantForm.email}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="part-phone">Phone *</Label>
                      <Input
                        id="part-phone"
                        required
                        placeholder="Enter phone number"
                        value={participantForm.phone}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            phone: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="part-dept">Department *</Label>
                      <Input
                        id="part-dept"
                        required
                        placeholder="Enter department"
                        value={participantForm.department}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            department: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="part-role">Role in Team *</Label>
                      <Input
                        id="part-role"
                        required
                        placeholder="Enter role in team"
                        value={participantForm.role_in_team}
                        onChange={(e) =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            role_in_team: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_SUGGESTIONS.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() =>
                          setParticipantForm((prev) => ({
                            ...prev,
                            role_in_team: role,
                          }))
                        }
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          participantForm.role_in_team === role
                            ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#DDD6FE]"
                            : "border-[#2B3852] bg-[#151D31] text-[#A1AEC2] hover:border-[#3D5075] hover:text-[#F8FAFC]"
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button type="submit" disabled={isPending}>
                      {isPending
                        ? "Saving..."
                        : editingParticipant
                        ? "Update Participant"
                        : "Add Participant"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
