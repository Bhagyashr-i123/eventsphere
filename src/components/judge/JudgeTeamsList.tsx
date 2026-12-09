"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Search, Users } from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { JudgeAssignedTeamItem } from "@/lib/judge-data";

interface JudgeTeamsListProps {
  teams: JudgeAssignedTeamItem[];
}

export default function JudgeTeamsList({ teams }: JudgeTeamsListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "evaluated"
  >("all");

  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of teams) {
      map.set(t.event_id, t.event_name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((team) => {
      if (eventFilter !== "all" && team.event_id !== eventFilter) {
        return false;
      }
      if (statusFilter === "pending" && team.is_evaluated) {
        return false;
      }
      if (statusFilter === "evaluated" && !team.is_evaluated) {
        return false;
      }
      if (!q) return true;
      return (
        team.team_name.toLowerCase().includes(q) ||
        team.event_name.toLowerCase().includes(q) ||
        (team.team_code ?? "").toLowerCase().includes(q) ||
        (team.project_title ?? "").toLowerCase().includes(q)
      );
    });
  }, [teams, eventFilter, statusFilter, searchQuery]);

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Assigned Teams</h1>
          <p className="mt-1 text-sm text-[#A1AEC2]">
            Teams specifically assigned to you for evaluation across active
            events.
          </p>
        </div>

        <Link href="/judge/evaluations">
          <Button>
            <Search className="h-4 w-4" />
            Lookup Team Code
          </Button>
        </Link>
      </div>

      {teams.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#2B3852] bg-[#151D31] p-4 shadow-[0_8px_24px_rgba(4,7,17,0.35)] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1AEC2]" />
              <Input
                placeholder="Search assigned teams, codes, events, or projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <select
              aria-label="Filter assigned teams by event"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 text-sm text-[#F8FAFC] focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35"
            >
              <option value="all">All Events ({teams.length})</option>
              {eventOptions.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "pending", "evaluated"] as const).map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={statusFilter === status ? "default" : "outline"}
                onClick={() => setStatusFilter(status)}
              >
                {status === "all"
                  ? "All"
                  : status === "pending"
                  ? "Pending"
                  : "Evaluated"}
              </Button>
            ))}
          </div>
        </div>
      )}

      {teams.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2B3852] bg-[#1C2740] text-[#22D3EE]">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-base font-semibold text-[#F8FAFC]">
              No assigned teams found.
            </p>
            <p className="mt-1 text-sm text-[#A1AEC2]">
              Wait for a Super Admin to assign teams to your judge account.
            </p>
          </CardContent>
        </Card>
      ) : filteredTeams.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-[#A1AEC2]">
            No assigned teams match your current filters.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b border-[#2B3852]">
            <CardTitle>Assigned Teams ({filteredTeams.length})</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Team</th>
                    <th className="py-3 pr-4">Project Title</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {filteredTeams.map((team) => {
                    const evaluateHref = team.team_code
                      ? `/judge/evaluations?code=${encodeURIComponent(
                          team.team_code
                        )}`
                      : "/judge/evaluations";

                    return (
                      <tr
                        key={team.team_id}
                        className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                      >
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold">{team.event_name}</p>
                          <span className="text-xs capitalize text-[#A1AEC2]">
                            {team.event_status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">
                              {team.team_name}
                            </span>
                            {team.team_code && (
                              <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                                {team.team_code}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-[#CBD5E1]">
                          {team.project_title || "No project title set"}
                        </td>
                        <td className="py-3.5 pr-4">
                          {team.is_evaluated ? (
                            <Badge
                              label={`Evaluated (${team.total_score ?? 0}/100)`}
                              variant="green"
                            />
                          ) : (
                            <Badge label="Pending" variant="orange" />
                          )}
                        </td>
                        <td className="py-3.5 text-right">
                          {team.is_evaluated ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Submitted
                            </span>
                          ) : team.event_status === "judging" ? (
                            <Link href={evaluateHref}>
                              <Button size="sm">
                                Evaluate
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          ) : (
                            <span className="text-xs text-[#A1AEC2]">
                              Event is {team.event_status}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
