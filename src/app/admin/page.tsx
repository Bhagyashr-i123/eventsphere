import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  Gavel,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";

import Badge from "@/components/Badge";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

const statCards = [
  {
    key: "events",
    label: "Total Events",
    subtitle: "Configured events",
    icon: CalendarDays,
    accentHex: "#8B5CF6",
    accentBg: "bg-[#8B5CF6]/18 border-[#8B5CF6]/40 text-[#C4B5FD]",
    topBar: "from-[#8B5CF6] to-[#6366F1]",
    glow: "radial-gradient(120% 90% at 100% 0%, rgba(139,92,246,0.2), transparent 60%)",
    href: "/admin/events",
  },
  {
    key: "teams",
    label: "Active Teams",
    subtitle: "Registered projects",
    icon: Users,
    accentHex: "#22D3EE",
    accentBg: "bg-[#22D3EE]/16 border-[#22D3EE]/38 text-[#67E8F9]",
    topBar: "from-[#22D3EE] to-[#0EA5E9]",
    glow: "radial-gradient(120% 90% at 100% 0%, rgba(34,211,238,0.18), transparent 60%)",
    href: "/admin/teams",
  },
  {
    key: "judges",
    label: "Registered Judges",
    subtitle: "Evaluation panel",
    icon: Gavel,
    accentHex: "#FBBF24",
    accentBg: "bg-[#FBBF24]/16 border-[#FBBF24]/38 text-[#FDE68A]",
    topBar: "from-[#FBBF24] to-[#FB7185]",
    glow: "radial-gradient(120% 90% at 100% 0%, rgba(251,191,36,0.17), transparent 60%)",
    href: "/admin/judges",
  },
  {
    key: "evaluations",
    label: "Evaluations",
    subtitle: "Submitted scorecards",
    icon: ClipboardCheck,
    accentHex: "#34D399",
    accentBg: "bg-[#34D399]/16 border-[#34D399]/38 text-[#6EE7B7]",
    topBar: "from-[#34D399] to-[#22D3EE]",
    glow: "radial-gradient(120% 90% at 100% 0%, rgba(52,211,153,0.18), transparent 60%)",
    href: "/admin/evaluations",
  },
] as const;

const quickLinks = [
  {
    label: "Manage Events",
    desc: "Schedules & venues",
    href: "/admin/events",
    icon: CalendarDays,
    iconWrap: "bg-[#8B5CF6]/16 border-[#8B5CF6]/35 text-[#C4B5FD]",
  },
  {
    label: "Manage Teams",
    desc: "Codes & participants",
    href: "/admin/teams",
    icon: Users,
    iconWrap: "bg-[#22D3EE]/16 border-[#22D3EE]/35 text-[#67E8F9]",
  },
  {
    label: "Manage Judges",
    desc: "Accounts & assignments",
    href: "/admin/judges",
    icon: Gavel,
    iconWrap: "bg-[#FBBF24]/16 border-[#FBBF24]/35 text-[#FDE68A]",
  },
  {
    label: "View Evaluations",
    desc: "Scores & feedback",
    href: "/admin/evaluations",
    icon: ClipboardCheck,
    iconWrap: "bg-[#34D399]/16 border-[#34D399]/35 text-[#6EE7B7]",
  },
  {
    label: "View Results",
    desc: "Standings & winners",
    href: "/admin/results",
    icon: Activity,
    iconWrap: "bg-[#FB7185]/16 border-[#FB7185]/35 text-[#FDA4AF]",
  },
];

const EVENT_STATUS_BADGE: Record<
  string,
  "blue" | "green" | "coral" | "muted"
> = {
  upcoming: "blue",
  active: "green",
  judging: "coral",
  completed: "muted",
};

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

  await requireRole("super_admin");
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
    { label: "Upcoming", count: upcomingResult.count ?? 0, color: "bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]", dot: "bg-[#22D3EE]" },
    { label: "Active", count: activeResult.count ?? 0, color: "bg-gradient-to-r from-[#34D399] to-[#10B981]", dot: "bg-[#34D399]" },
    { label: "Judging", count: judgingResult.count ?? 0, color: "bg-gradient-to-r from-[#FB7185] to-[#FBBF24]", dot: "bg-[#FB7185]" },
    { label: "Completed", count: completedResult.count ?? 0, color: "bg-[#64748B]", dot: "bg-[#94A3B8]" },
  ];

  const recentEvents = recentEventsResult.data ?? [];

  return (
    <div className="space-y-8 text-[#F8FAFC]">
      {/* Gradient Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#8B5CF6]/35 bg-gradient-to-r from-[#1E1645] via-[#1B2248] to-[#122645] p-6 shadow-[0_14px_40px_rgba(4,7,17,0.5)] sm:p-7">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#22D3EE]/18 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-[#8B5CF6]/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/18 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#DDD6FE]">
              <Sparkles size={12} className="text-[#22D3EE]" />
              Welcome back
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Dashboard Overview
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#C7D2E5]">
              Monitor events, team registrations, judge assignments, and live evaluation progress.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin/evaluations"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2B3852] bg-[#151D31]/90 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] transition-all duration-150 hover:border-[#22D3EE]/50 hover:bg-[#1C2740] active:scale-[0.98]"
            >
              <ClipboardCheck size={16} className="text-[#22D3EE]" />
              Review Evaluations
            </Link>
            <Link
              href="/admin/events"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(139,92,246,0.42)] transition-all duration-150 hover:from-[#9D74FF] hover:to-[#7477F8] hover:shadow-[0_6px_24px_rgba(139,92,246,0.55)] active:scale-[0.98]"
            >
              <Plus size={16} />
              Manage Events
            </Link>
          </div>
        </div>
      </section>

      {/* Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.key}
              href={item.href}
              className="group relative overflow-hidden rounded-2xl border border-[#2B3852] bg-[#151D31] p-5 shadow-[0_8px_24px_rgba(4,7,17,0.4)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3F5378] hover:bg-[#19233B] hover:shadow-[0_14px_32px_rgba(4,7,17,0.55)]"
              style={{ backgroundImage: item.glow }}
            >
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${item.topBar}`}
              />
              <div className="flex items-center justify-between">
                <div className={`rounded-xl border p-2.5 transition-transform duration-200 group-hover:scale-105 ${item.accentBg}`}>
                  <Icon size={19} />
                </div>
                <ArrowUpRight
                  size={16}
                  className="text-[#A1AEC2] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F8FAFC]"
                />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#A1AEC2]">
                {item.label}
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="text-3xl font-bold tracking-tight tabular-nums text-[#F8FAFC]">
                  {stats[item.key]}
                </p>
                <span className="text-xs text-[#A1AEC2]">{item.subtitle}</span>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Recent Events + Status Distribution */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-[#2B3852] bg-[#151D31] p-6 shadow-[0_8px_28px_rgba(4,7,17,0.4)] xl:col-span-2">
          <div className="mb-5 flex items-center justify-between border-b border-[#2B3852] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                Recent Events
              </h2>
              <p className="mt-0.5 text-xs text-[#A1AEC2]">
                Latest events and evaluation tracks in your database
              </p>
            </div>
            <Link
              href="/admin/events"
              className="text-xs font-semibold text-[#22D3EE] hover:text-[#67E8F9] hover:underline"
            >
              View all
            </Link>
          </div>

          {recentEventsResult.error ? (
            <p className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 p-4 text-sm text-[#FDA4AF]">
              Unable to load events. Please refresh or check database access.
            </p>
          ) : recentEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2B3852] bg-[#0B1020]/50 py-10 text-center">
              <CalendarDays className="mx-auto mb-3 text-[#22D3EE]" size={28} />
              <p className="text-sm font-semibold text-[#F8FAFC]">
                No events created yet
              </p>
              <p className="mt-1 text-xs text-[#A1AEC2]">
                Your events will appear here once added.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#2B3852]/70">
              {recentEvents.map((event) => (
                <div
                  key={event.id}
                  className="-mx-2 flex flex-col justify-between gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#1C2740]/60 first:pt-2 last:pb-2 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#F8FAFC]">
                      {event.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A1AEC2]">
                      {formatDate(event.start_date)} – {formatDate(event.end_date)}
                    </p>
                  </div>
                  <Badge
                    label={event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                    variant={EVENT_STATUS_BADGE[event.status] ?? "muted"}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#2B3852] bg-[#151D31] p-6 shadow-[0_8px_28px_rgba(4,7,17,0.4)]">
          <div className="border-b border-[#2B3852] pb-4">
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Event Lifecycle
            </h2>
            <p className="mt-0.5 text-xs text-[#A1AEC2]">
              Distribution across {stats.events} total{" "}
              {stats.events === 1 ? "event" : "events"}
            </p>
          </div>

          {/* Stacked summary bar */}
          <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full border border-[#2B3852] bg-[#0B1020]">
            {stats.events > 0 &&
              eventStatuses.map((status) =>
                status.count > 0 ? (
                  <div
                    key={`seg-${status.label}`}
                    className={`es-bar-grow h-full ${status.color}`}
                    style={{ width: `${(status.count / stats.events) * 100}%` }}
                    title={`${status.label}: ${status.count}`}
                  />
                ) : null
              )}
          </div>

          <div className="mt-5 space-y-4">
            {eventStatuses.map((status) => {
              const pct = stats.events
                ? Math.round((status.count / stats.events) * 100)
                : 0;
              return (
                <div key={status.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-[#CBD5E1]">
                      <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>
                    <span className="font-semibold tabular-nums text-[#F8FAFC]">
                      {status.count}{" "}
                      <span className="font-normal text-[#A1AEC2]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#0B1020]">
                    <div
                      className={`es-bar-grow h-full rounded-full ${status.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quick Access */}
      <section className="rounded-2xl border border-[#2B3852] bg-[#151D31] p-6 shadow-[0_8px_28px_rgba(4,7,17,0.4)]">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Quick Access</h2>
          <p className="mt-0.5 text-xs text-[#A1AEC2]">
            Jump directly to core administration modules
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {quickLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8B5CF6]/55 hover:bg-[#1C2740] hover:shadow-[0_10px_24px_rgba(4,7,17,0.45)]"
              >
                <div className={`rounded-lg border p-2 transition-transform duration-150 group-hover:scale-105 ${item.iconWrap}`}>
                  <Icon size={17} />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-[#F8FAFC]">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#A1AEC2]">
                    {item.desc}
                  </span>
                </div>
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
        <div className="space-y-6">
          <div className="h-28 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-32 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
            <div className="h-32 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
            <div className="h-32 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
            <div className="h-32 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
          </div>
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
