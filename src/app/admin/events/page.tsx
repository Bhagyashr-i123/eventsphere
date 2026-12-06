import { Suspense } from "react";
import { connection } from "next/server";
import EventsManager, {
  type EventWithTeamCount,
} from "@/components/admin/EventsManager";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type EventRow = Database["public"]["Tables"]["events"]["Row"];

async function EventsContent() {
  await connection();
  await requireRole("super_admin");

  const supabase = await createClient();
  let schemaWarning: string | null = null;
  let events: EventRow[] = [];

  const { data: fullEvents, error: fullError } = await supabase
    .from("events")
    .select(
      "id, name, description, status, start_date, end_date, venue, created_by, created_at"
    )
    .order("created_at", { ascending: false });

  if (fullError) {
    // Graceful fallback if venue column migration has not been executed yet
    if (fullError.message.toLowerCase().includes("venue")) {
      schemaWarning =
        "The `events.venue` column is not present yet in Supabase. Apply migration `supabase/migrations/20261204_event_venue_participants_limit.sql` manually to enable saving venues.";
      const { data: baseEvents, error: baseError } = await supabase
        .from("events")
        .select(
          "id, name, description, status, start_date, end_date, created_by, created_at"
        )
        .order("created_at", { ascending: false });

      if (baseError) {
        throw new Error(baseError.message);
      }

      events = (baseEvents ?? []).map((row) => ({
        ...row,
        venue: null,
      }));
    } else {
      throw new Error(fullError.message);
    }
  } else {
    events = fullEvents ?? [];
  }

  const { data: teamRows } = await supabase
    .from("teams")
    .select("id, event_id")
    .eq("is_deleted", false);

  const countByEvent = new Map<string, number>();
  for (const row of teamRows ?? []) {
    countByEvent.set(row.event_id, (countByEvent.get(row.event_id) ?? 0) + 1);
  }

  const initialEvents: EventWithTeamCount[] = events.map((event) => ({
    ...event,
    teamCount: countByEvent.get(event.id) ?? 0,
  }));

  return (
    <EventsManager
      initialEvents={initialEvents}
      schemaWarning={schemaWarning}
    />
  );
}

export default function AdminEventsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-[#1E2D4D]/60" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-44 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
            <div className="h-44 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
          </div>
        </div>
      }
    >
      <EventsContent />
    </Suspense>
  );
}
