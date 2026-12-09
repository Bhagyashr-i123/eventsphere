import { Suspense } from "react";
import { connection } from "next/server";
import Badge from "@/components/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

async function JudgeHistoryContent() {
  await connection();
  const profile = await requireRole("judge");
  const supabase = await createClient();

  const { data: evaluations, error: evalsError } = await supabase
    .from("evaluations")
    .select(
      "id, team_id, event_id, score_innovation, score_execution, score_presentation, score_impact, total_score, submitted_at"
    )
    .eq("judge_id", profile.userId)
    .order("submitted_at", { ascending: false });

  if (evalsError) throw new Error(evalsError.message);

  const rows = evaluations ?? [];
  const teamIds = Array.from(new Set(rows.map((r) => r.team_id)));
  const eventIds = Array.from(new Set(rows.map((r) => r.event_id)));

  const [teamsRes, eventsRes] = await Promise.all([
    teamIds.length > 0
      ? supabase.from("teams").select("id, name, code").in("id", teamIds)
      : Promise.resolve({ data: [], error: null }),
    eventIds.length > 0
      ? supabase.from("events").select("id, name").in("id", eventIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (teamsRes.error) throw new Error(teamsRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const teamMap = new Map(
    (teamsRes.data ?? []).map((t) => [t.id, `${t.name} (${t.code})`])
  );
  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Evaluation History
        </h1>
        <p className="mt-1 text-sm text-[#A1AEC2]">
          Submitted evaluations for {profile.fullName ?? profile.email}.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle>Your Submitted Evaluations ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#A1AEC2]">
              No evaluations submitted yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Team</th>
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Submitted At</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                    >
                      <td className="py-3 pr-4 font-semibold">
                        {teamMap.get(row.team_id) ?? "Assigned Team"}
                      </td>
                      <td className="py-3 pr-4 text-[#A1AEC2]">
                        {eventMap.get(row.event_id) ?? "Event"}
                      </td>
                      <td className="py-3 pr-4 font-bold tabular-nums text-[#22D3EE]">
                        {row.total_score}/100
                      </td>
                      <td className="py-3 pr-4 text-xs tabular-nums text-[#A1AEC2]">
                        {new Date(row.submitted_at).toLocaleString()}
                      </td>
                      <td className="py-3">
                        <Badge label="Submitted" variant="green" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function JudgeHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
      }
    >
      <JudgeHistoryContent />
    </Suspense>
  );
}
