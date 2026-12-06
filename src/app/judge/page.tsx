import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Search,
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
  "blue" | "green" | "violet" | "muted"
> = {
  upcoming: "blue",
  active: "green",
  judging: "violet",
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
    <div className="space-y-6 text-[#F0F4FF]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-[#8192A2]">
            Signed in as {profile.fullName ?? profile.email}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Judge Overview
          </h1>
          <p className="mt-1 text-sm text-[#8192A2]">
            View your assigned teams and track evaluation progress across
            events.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/judge/teams">
            <Button variant="outline">
              <Users className="h-4 w-4" />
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Total Assigned Teams</p>
              <p className="mt-1 text-3xl font-bold text-[#3A8DFF]">
                {totalAssigned}
              </p>
            </div>
            <ClipboardList className="h-6 w-6 text-[#3A8DFF]" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Evaluations Completed</p>
              <p className="mt-1 text-3xl font-bold text-emerald-400">
                {completedCount}
              </p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-[#8192A2]">Pending Evaluations</p>
              <p className="mt-1 text-3xl font-bold text-amber-400">
                {pendingCount}
              </p>
            </div>
            <Clock className="h-6 w-6 text-amber-400" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-[#F0F4FF]">
              Overall Evaluation Progress
            </span>
            <span className="text-xs text-[#8192A2]">
              {completedCount} of {totalAssigned} completed ({progressPct}%)
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B1020]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3A8DFF] to-[#8B5CF6] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {groupedByEvent.size === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-3 h-8 w-8 text-[#8192A2]" />
            <p className="text-base font-medium text-[#F0F4FF]">
              No teams assigned to you yet.
            </p>
            <p className="mt-1 text-sm text-[#8192A2]">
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
                <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-[#1E2D4D] pb-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CardTitle className="text-lg">{eventName}</CardTitle>
                    <Badge
                      label={eventStatus.toUpperCase()}
                      variant={EVENT_STATUS_VARIANT[eventStatus] ?? "muted"}
                    />
                  </div>
                  <span className="text-xs text-[#8192A2]">
                    {items.filter((i) => i.is_evaluated).length}/{items.length}{" "}
                    evaluated
                  </span>
                </CardHeader>

                <CardContent className="divide-y divide-[#1E2D4D] pt-2">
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
                            <p className="font-semibold text-[#F0F4FF]">
                              {item.team_name}
                            </p>
                            {item.team_code && (
                              <span className="rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-2 py-0.5 font-mono text-xs text-[#3A8DFF]">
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
                          <p className="text-xs text-[#8192A2]">
                            Project:{" "}
                            {item.project_title || "No project title provided"}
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
                            <span className="text-xs text-[#8192A2]">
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
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#8192A2]">
          Loading Judge Dashboard...
        </div>
      }
    >
      <JudgeDashboardContent />
    </Suspense>
  );
}
