import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth-server";
import {
  fetchJudgeAssignedTeams,
  type JudgeAssignedTeamItem,
} from "@/lib/judge-data";

const EVENT_STATUS_VARIANT: Record<
  string,
  "blue" | "green" | "coral" | "muted"
> = {
  upcoming: "blue",
  active: "green",
  judging: "coral",
  completed: "muted",
};

async function JudgeDashboardContent() {
  await connection();
  const profile = await requireRole("judge");
  const teams = await fetchJudgeAssignedTeams();

  const totalAssigned = teams.length;
  const completedCount = teams.filter((t) => t.is_evaluated).length;
  const pendingCount = totalAssigned - completedCount;
  const progressPct =
    totalAssigned > 0 ? Math.round((completedCount / totalAssigned) * 100) : 0;

  const groupedByEvent = new Map<
    string,
    { eventName: string; eventStatus: string; items: JudgeAssignedTeamItem[] }
  >();

  for (const item of teams) {
    const existing = groupedByEvent.get(item.event_id);
    if (existing) {
      existing.items.push(item);
    } else {
      groupedByEvent.set(item.event_id, {
        eventName: item.event_name,
        eventStatus: item.event_status,
        items: [item],
      });
    }
  }

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="relative overflow-hidden rounded-2xl border border-[#8B5CF6]/35 bg-gradient-to-r from-[#1E1645] via-[#1B2248] to-[#122645] p-6 shadow-[0_14px_40px_rgba(4,7,17,0.5)]">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#22D3EE]/18 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/18 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#DDD6FE]">
              <Sparkles className="h-3 w-3 text-[#22D3EE]" />
              Signed in as {profile.fullName ?? profile.email}
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Judge Overview
            </h1>
            <p className="mt-1 text-sm text-[#C7D2E5]">
              View your assigned teams and track evaluation progress across events.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link href="/judge/teams">
              <Button variant="outline">
                <Users className="h-4 w-4 text-[#22D3EE]" />
                My Assigned Teams
              </Button>
            </Link>
            <Link href="/judge/evaluations">
              <Button>
                <Search className="h-4 w-4" />
                Evaluate by Team Code
              </Button>
            </Link>
          </div>
        </div>
      </div>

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
                Total Assigned Teams
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#F8FAFC]">
                {totalAssigned}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/18 text-[#C4B5FD]">
              <ClipboardList className="h-5 w-5" />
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
                Evaluations Completed
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#34D399]">
                {completedCount}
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
                Pending Evaluations
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#FBBF24]">
                {pendingCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/16 text-[#FDE68A]">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-[#F8FAFC]">
              Overall Evaluation Progress
            </span>
            <span className="text-xs font-medium tabular-nums text-[#A1AEC2]">
              {completedCount} of {totalAssigned} completed ({progressPct}%)
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-[#2B3852] bg-[#0B1020]">
            <div
              className="es-bar-grow h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#34D399]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {groupedByEvent.size === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2B3852] bg-[#1C2740] text-[#22D3EE]">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold text-[#F8FAFC]">
              No teams assigned to you yet.
            </p>
            <p className="mt-1 text-sm text-[#A1AEC2]">
              Once a Super Admin assigns teams to your judge account, they will
              appear here grouped by event.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Array.from(groupedByEvent.entries()).map(
            ([eventId, { eventName, eventStatus, items }]) => (
              <Card key={eventId}>
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-[#2B3852] pb-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CardTitle className="text-lg">{eventName}</CardTitle>
                    <Badge
                      label={eventStatus.toUpperCase()}
                      variant={EVENT_STATUS_VARIANT[eventStatus] ?? "muted"}
                    />
                  </div>
                  <span className="text-xs font-medium tabular-nums text-[#A1AEC2]">
                    {items.filter((i) => i.is_evaluated).length}/{items.length}{" "}
                    evaluated
                  </span>
                </CardHeader>

                <CardContent className="divide-y divide-[#2B3852]/70 pt-2">
                  {items.map((item) => {
                    const evaluateHref = item.team_code
                      ? `/judge/evaluations?code=${encodeURIComponent(
                          item.team_code
                        )}`
                      : "/judge/evaluations";

                    return (
                      <div
                        key={item.team_id}
                        className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-[#F8FAFC]">
                              {item.team_name}
                            </p>
                            {item.team_code && (
                              <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                                {item.team_code}
                              </span>
                            )}
                            <Badge
                              label={
                                item.is_evaluated
                                  ? `Evaluated (${item.total_score ?? 0}/100)`
                                  : "Pending"
                              }
                              variant={item.is_evaluated ? "green" : "orange"}
                            />
                          </div>
                          <p className="text-xs text-[#A1AEC2]">
                            Project:{" "}
                            <span className="font-medium text-[#CBD5E1]">
                              {item.project_title || "No project title provided"}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {item.is_evaluated ? (
                            <Link href="/judge/history">
                              <Button size="sm" variant="outline">
                                View in History
                              </Button>
                            </Link>
                          ) : item.event_status === "judging" ? (
                            <Link href={evaluateHref}>
                              <Button size="sm">
                                Evaluate
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          ) : (
                            <span className="text-xs text-[#A1AEC2]">
                              Judging opens when event is in judging status
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )
          )}
        </div>
      )}
    </div>
  );
}

export default function JudgeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm font-medium text-[#A1AEC2]">
          Loading Judge Dashboard...
        </div>
      }
    >
      <JudgeDashboardContent />
    </Suspense>
  );
}
