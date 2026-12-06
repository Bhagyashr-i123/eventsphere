import { Suspense } from "react";
import { connection } from "next/server";
import TeamsManager, {
  type EventOption,
  type TeamWithParticipants,
} from "@/components/admin/TeamsManager";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type ParticipantRow = Database["public"]["Tables"]["participants"]["Row"];

interface AdminTeamsPageProps {
  searchParams: Promise<{ eventId?: string }>;
}

async function TeamsContent({ searchParams }: AdminTeamsPageProps) {
  await connection();
  await requireRole("super_admin");

  const resolvedParams = await searchParams;
  const supabase = await createClient();

  const [{ data: eventsData, error: eventsError }, { data: teamsData, error: teamsError }] =
    await Promise.all([
      supabase
        .from("events")
        .select("id, name, status, start_date")
        .order("created_at", { ascending: false }),
      supabase
        .from("teams")
        .select(
          "id, event_id, name, code, leader_name, leader_id, project_title, project_description, submission_url, status, is_deleted, created_at"
        )
        .eq("is_deleted", false)
        .order("created_at", { ascending: false }),
    ]);

  if (eventsError) {
    throw new Error(eventsError.message);
  }
  if (teamsError) {
    throw new Error(teamsError.message);
  }

  let schemaWarning: string | null = null;
  let participants: ParticipantRow[] = [];

  const { data: fullParticipants, error: participantsError } = await supabase
    .from("participants")
    .select(
      "id, team_id, name, usn, email, phone, department, role_in_team, user_id, created_at"
    )
    .order("created_at", { ascending: true });

  if (participantsError) {
    const msg = participantsError.message.toLowerCase();
    if (
      msg.includes("usn") ||
      msg.includes("phone") ||
      msg.includes("department")
    ) {
      schemaWarning =
        "Columns `usn`, `phone`, and `department` are not present yet on `public.participants`. Apply migration `supabase/migrations/20261204_event_venue_participants_limit.sql` manually before adding/editing participant details.";

      const { data: baseParticipants, error: baseError } = await supabase
        .from("participants")
        .select("id, team_id, name, email, role_in_team, user_id, created_at")
        .order("created_at", { ascending: true });

      if (baseError) {
        throw new Error(baseError.message);
      }

      participants = (baseParticipants ?? []).map((row) => ({
        ...row,
        usn: null,
        phone: null,
        department: null,
      }));
    } else {
      throw new Error(participantsError.message);
    }
  } else {
    participants = fullParticipants ?? [];
  }

  const participantsByTeam = new Map<string, ParticipantRow[]>();
  for (const participant of participants) {
    const list = participantsByTeam.get(participant.team_id);
    if (list) {
      list.push(participant);
    } else {
      participantsByTeam.set(participant.team_id, [participant]);
    }
  }

  const events: EventOption[] = eventsData ?? [];
  const initialTeams: TeamWithParticipants[] = (teamsData ?? []).map(
    (team) => ({
      ...team,
      participants: participantsByTeam.get(team.id) ?? [],
    })
  );

  return (
    <TeamsManager
      events={events}
      initialTeams={initialTeams}
      initialSelectedEventId={resolvedParams.eventId ?? "all"}
      schemaWarning={schemaWarning}
    />
  );
}

export default function AdminTeamsPage({ searchParams }: AdminTeamsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-[#1E2D4D]/60" />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="h-52 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
            <div className="h-52 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
          </div>
        </div>
      }
    >
      <TeamsContent searchParams={searchParams} />
    </Suspense>
  );
}
