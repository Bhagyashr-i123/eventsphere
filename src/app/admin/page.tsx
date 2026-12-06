import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  CalendarDays,
  Users,
  Gavel,
  ClipboardCheck,
  ArrowUpRight,
  Plus,
  Activity,
} from "lucide-react";

import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

const statCards = [
  { key: "events", label: "Total Events", icon: CalendarDays, color: "text-blue-400", href: "/admin/events" },
  { key: "teams", label: "Total Teams", icon: Users, color: "text-violet-400", href: "/admin/teams" },
  { key: "judges", label: "Total Judges", icon: Gavel, color: "text-amber-400", href: "/admin/judges" },
  { key: "evaluations", label: "Evaluations", icon: ClipboardCheck, color: "text-emerald-400", href: "/admin/evaluations" },
] as const;

const quickLinks = [
  { label: "Manage Events", href: "/admin/events", icon: CalendarDays },
  { label: "Manage Teams", href: "/admin/teams", icon: Users },
  { label: "Manage Judges", href: "/admin/judges", icon: Gavel },
  { label: "View Evaluations", href: "/admin/evaluations", icon: ClipboardCheck },
  { label: "View Results", href: "/admin/results", icon: Activity },
];

function formatDate(date: string | null) {
  if (!date) return "Date not set";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function AdminDashboardContent() {
  await connection();

  const profile = await requireRole("super_admin");
  const supabase = await createClient();

  const [
    eventsResult,
    teamsResult,
    judgesResult,
    evaluationsResult,
    recentEventsResult,
    upcomingResult,
    activeResult,
    judgingResult,
    completedResult,
  ] = await Promise.all([
    supabase.from("events").select("*", { count: "exact", head: true }),
    supabase.from("teams").select("*", { count: "exact", head: true }).eq("is_deleted", false),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "judge"),
    supabase.from("evaluations").select("*", { count: "exact", head: true }),
    supabase.from("events").select("id, name, status, start_date, end_date").order("created_at", { ascending: false }).limit(5),
    supabase.from("events").select("*", { count: "exact", head: true }).eq("status", "upcoming"),
    supabase.from("events").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("events").select("*", { count: "exact", head: true }).eq("status", "judging"),
    supabase.from("events").select("*", { count: "exact", head: true }).eq("status", "completed"),
  ]);

  const stats = {
    events: eventsResult.count ?? 0,
    teams: teamsResult.count ?? 0,
    judges: judgesResult.count ?? 0,
    evaluations: evaluationsResult.count ?? 0,
  };

  const eventStatuses = [
    { label: "Upcoming", count: upcomingResult.count ?? 0, color: "bg-blue-400" },
    { label: "Active", count: activeResult.count ?? 0, color: "bg-emerald-400" },
    { label: "Judging", count: judgingResult.count ?? 0, color: "bg-amber-400" },
    { label: "Completed", count: completedResult.count ?? 0, color: "bg-violet-400" },
  ];

  const recentEvents = recentEventsResult.data ?? [];

  return (
    <div className="space-y-8 text-[#F0F4FF]">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-[#8192A2]">Welcome back, {profile.fullName ?? "Super Admin"}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Dashboard Overview</h1>
          <p className="mt-1 text-sm text-[#8192A2]">
            Monitor your events, teams and evaluation activity.
          </p>
        </div>

        <Link
          href="/admin/events"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3A8DFF] to-[#7057F5] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Plus size={17} />
          Manage Events
        </Link>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.key}
              href={item.href}
              className="rounded-2xl border border-[#1E2D4D] bg-[#151E33] p-5 transition hover:border-[#3A8DFF]/60"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-[#0B1020] p-2.5">
                  <Icon size={20} className={item.color} />
                </div>
                <ArrowUpRight size={16} className="text-[#8192A2]" />
              </div>
              <p className="mt-4 text-sm text-[#8192A2]">{item.label}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{stats[item.key]}</p>
            </Link>
          );
        })}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-[#1E2D4D] bg-[#151E33] p-6 xl:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Recent Events</h2>
              <p className="mt-1 text-xs text-[#8192A2]">Latest events in your database</p>
            </div>
            <Link href="/admin/events" className="text-sm text-blue-400 hover:text-blue-300">
              View all
            </Link>
          </div>

          {recentEventsResult.error ? (
            <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-300">
              Unable to load events. Please refresh or check database access.
            </p>
          ) : recentEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#1E2D4D] py-10 text-center">
              <CalendarDays className="mx-auto mb-3 text-[#8192A2]" size={28} />
              <p className="text-sm font-medium">No events created yet</p>
              <p className="mt-1 text-xs text-[#8192A2]">Your events will appear here once added.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentEvents.map((event) => (
                <div key={event.id} className="flex flex-col justify-between gap-3 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/50 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-medium">{event.name}</p>
                    <p className="mt-1 text-xs text-[#8192A2]">
                      {formatDate(event.start_date)} – {formatDate(event.end_date)}
                    </p>
                  </div>
                  <span className="w-fit rounded-full border border-[#3A8DFF]/20 bg-[#3A8DFF]/10 px-3 py-1 text-xs capitalize text-blue-300">
                    {event.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#1E2D4D] bg-[#151E33] p-6">
          <h2 className="font-semibold">Event Status</h2>
          <p className="mt-1 text-xs text-[#8192A2]">Events by current status</p>

          <div className="mt-6 space-y-5">
            {eventStatuses.map((status) => (
              <div key={status.label}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-[#B7C3D4]">{status.label}</span>
                  <span className="font-semibold tabular-nums">{status.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#0B1020]">
                  <div
                    className={`h-full rounded-full ${status.color}`}
                    style={{
                      width: `${stats.events ? (status.count / stats.events) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#1E2D4D] bg-[#151E33] p-6">
        <h2 className="font-semibold">Quick Access</h2>
        <p className="mt-1 text-xs text-[#8192A2]">Navigate to the main administration modules</p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {quickLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/50 p-4 transition hover:border-[#3A8DFF]/60"
              >
                <Icon size={19} className="shrink-0 text-blue-400" />
                <span className="text-sm font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#8192A2]">
          Loading Super Admin Dashboard...
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
