"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Calendar,
  Edit3,
  Eye,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createEventAction,
  deleteEventAction,
  updateEventAction,
} from "@/app/actions/admin-events";
import type { Database } from "@/types/database.types";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type EventStatus = EventRow["status"];

export interface EventWithTeamCount extends EventRow {
  teamCount: number;
}

interface EventsManagerProps {
  initialEvents: EventWithTeamCount[];
  schemaWarning?: string | null;
}

const STATUS_BADGE_MAP: Record<
  EventStatus,
  { label: string; variant: "blue" | "green" | "violet" | "muted" }
> = {
  upcoming: { label: "Upcoming", variant: "blue" },
  active: { label: "Active", variant: "green" },
  judging: { label: "Judging", variant: "violet" },
  completed: { label: "Completed", variant: "muted" },
};

const EMPTY_FORM = {
  name: "",
  description: "",
  start_date: "",
  end_date: "",
  venue: "",
  status: "upcoming" as EventStatus,
};

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return "Dates TBD";
  if (start && end && start !== end) return `${start} to ${end}`;
  return start ?? end ?? "Dates TBD";
}

export default function EventsManager({
  initialEvents,
  schemaWarning,
}: EventsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EventStatus>("all");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventWithTeamCount | null>(
    null
  );
  const [viewingEvent, setViewingEvent] = useState<EventWithTeamCount | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formState, setFormState] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialEvents.filter((event) => {
      if (statusFilter !== "all" && event.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        event.name.toLowerCase().includes(q) ||
        (event.venue ?? "").toLowerCase().includes(q) ||
        (event.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialEvents, searchQuery, statusFilter]);

  function openCreateForm() {
    setEditingEvent(null);
    setFormState(EMPTY_FORM);
    setFeedback(null);
    setIsFormOpen(true);
  }

  function openEditForm(event: EventWithTeamCount) {
    setEditingEvent(event);
    setFormState({
      name: event.name,
      description: event.description ?? "",
      start_date: event.start_date ?? "",
      end_date: event.end_date ?? "",
      venue: event.venue ?? "",
      status: event.status,
    });
    setFeedback(null);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingEvent(null);
    setFormState(EMPTY_FORM);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = editingEvent
        ? await updateEventAction({ id: editingEvent.id, ...formState })
        : await createEventAction(formState);

      if (!result.ok) {
        setFeedback({ type: "error", text: result.error });
        return;
      }

      setFeedback({ type: "success", text: result.message });
      closeForm();
      router.refresh();
    });
  }

  function handleDelete(eventId: string) {
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteEventAction(eventId);
      if (!result.ok) {
        setFeedback({ type: "error", text: result.error });
        setConfirmDeleteId(null);
        return;
      }
      setFeedback({ type: "success", text: result.message });
      setConfirmDeleteId(null);
      if (viewingEvent?.id === eventId) {
        setViewingEvent(null);
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#F0F4FF]">
            Event Management
          </h1>
          <p className="mt-1 text-sm text-[#8192A2]">
            Create and manage multiple events, venues, schedules, and statuses.
          </p>
        </div>
        <Button onClick={openCreateForm} disabled={isPending}>
          <Plus className="h-4 w-4" />
          Create Event
        </Button>
      </div>

      {schemaWarning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {schemaWarning}
        </div>
      )}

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
            className="ml-4 text-xs opacity-75 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isFormOpen && (
        <Card className="border-[#3A8DFF]/40">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle>
              {editingEvent ? `Edit Event: ${editingEvent.name}` : "Create New Event"}
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={closeForm}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="event-name">Event Name *</Label>
                  <Input
                    id="event-name"
                    required
                    placeholder="Enter event name"
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="event-status">Status *</Label>
                  <select
                    id="event-status"
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        status: e.target.value as EventStatus,
                      }))
                    }
                    className="flex h-11 w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2 text-sm text-[#F0F4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="active">Active</option>
                    <option value="judging">Judging</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="event-start-date">Event Date (Start)</Label>
                  <Input
                    id="event-start-date"
                    type="date"
                    value={formState.start_date}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        start_date: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="event-end-date">End Date (Optional)</Label>
                  <Input
                    id="event-end-date"
                    type="date"
                    value={formState.end_date}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        end_date: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="event-venue">Venue</Label>
                  <Input
                    id="event-venue"
                    placeholder="Enter event venue"
                    value={formState.venue}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, venue: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="event-description">Description</Label>
                  <textarea
                    id="event-description"
                    rows={3}
                    placeholder="Brief overview of event track, evaluation criteria, or logistics..."
                    value={formState.description}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="flex w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2.5 text-sm text-[#F0F4FF] placeholder:text-[#8192A2]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeForm}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending
                    ? "Saving..."
                    : editingEvent
                    ? "Save Changes"
                    : "Create Event"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8192A2]" />
          <Input
            placeholder="Search events by name, venue, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "upcoming", "active", "judging", "completed"] as const).map(
            (status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={statusFilter === status ? "default" : "outline"}
                onClick={() => setStatusFilter(status)}
              >
                {status === "all"
                  ? `All (${initialEvents.length})`
                  : STATUS_BADGE_MAP[status].label}
              </Button>
            )
          )}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-base font-medium text-[#F0F4FF]">
              {initialEvents.length === 0
                ? "No events created yet."
                : "No events match your current filter."}
            </p>
            <p className="mt-1 text-sm text-[#8192A2]">
              {initialEvents.length === 0
                ? "Create your first event to start adding teams and participants."
                : "Try adjusting the search query or status filter."}
            </p>
            {initialEvents.length === 0 && (
              <div className="mt-4">
                <Button onClick={openCreateForm} disabled={isPending}>
                  <Plus className="h-4 w-4" />
                  Create Event
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredEvents.map((event) => {
            const badge = STATUS_BADGE_MAP[event.status];
            return (
              <Card
                key={event.id}
                className="flex flex-col justify-between border-[#1E2D4D]"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <CardTitle className="text-lg text-[#F0F4FF]">
                        {event.name}
                      </CardTitle>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#8192A2]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#3A8DFF]" />
                          {formatDateRange(event.start_date, event.end_date)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#8B5CF6]" />
                          {event.venue || "Venue not set"}
                        </span>
                      </div>
                    </div>
                    <Badge label={badge.label} variant={badge.variant} />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="line-clamp-2 text-sm text-[#8192A2]">
                    {event.description || "No description provided."}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2D4D] pt-3">
                    <Link
                      href={`/admin/teams?eventId=${event.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3A8DFF] hover:underline"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {event.teamCount}{" "}
                      {event.teamCount === 1 ? "team" : "teams"}
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setViewingEvent(event)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => openEditForm(event)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>

                      {confirmDeleteId === event.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleDelete(event.id)}
                          >
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => setConfirmDeleteId(event.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {viewingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Event details"
        >
          <Card className="w-full max-w-lg border-[#3A8DFF]/40 bg-[#0B1020]">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="space-y-1">
                <CardTitle>{viewingEvent.name}</CardTitle>
                <Badge
                  label={STATUS_BADGE_MAP[viewingEvent.status].label}
                  variant={STATUS_BADGE_MAP[viewingEvent.status].variant}
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setViewingEvent(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#1E2D4D] bg-[#131B2E]/60 p-3.5">
                <div>
                  <p className="text-xs text-[#8192A2]">Date</p>
                  <p className="mt-0.5 font-medium text-[#F0F4FF]">
                    {formatDateRange(
                      viewingEvent.start_date,
                      viewingEvent.end_date
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8192A2]">Venue</p>
                  <p className="mt-0.5 font-medium text-[#F0F4FF]">
                    {viewingEvent.venue || "Not specified"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8192A2]">Teams</p>
                  <p className="mt-0.5 font-medium text-[#F0F4FF]">
                    {viewingEvent.teamCount} registered
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8192A2]">Created</p>
                  <p className="mt-0.5 font-medium text-[#F0F4FF]">
                    {new Date(viewingEvent.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#8192A2]">
                  Description
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-[#F0F4FF]/90">
                  {viewingEvent.description || "No description provided."}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Link href={`/admin/teams?eventId=${viewingEvent.id}`}>
                  <Button variant="secondary" size="sm">
                    <Users className="h-4 w-4" />
                    Manage Teams
                  </Button>
                </Link>
                <Button
                  size="sm"
                  onClick={() => {
                    const target = viewingEvent;
                    setViewingEvent(null);
                    openEditForm(target);
                  }}
                >
                  <Edit3 className="h-4 w-4" />
                  Edit Event
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
