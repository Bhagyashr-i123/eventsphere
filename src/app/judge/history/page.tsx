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
        <h1 className="text-2xl font-bold text-[#F0F4FF]">Evaluation History</h1>
        <p className="mt-1 text-sm text-[#8192A2]">
          Submitted evaluations for {profile.fullName ?? profile.email}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Submitted Evaluations ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#8192A2]">
              No evaluations submitted yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2D4D] text-xs uppercase text-[#8192A2]">
                    <th className="py-3 pr-4">Team</th>
                    <th className="py-3 pr-4">Event</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Submitted At</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2D4D]">
                  {rows.map((row) => (
                    <tr key={row.id} className="text-[#F0F4FF]">
                      <td className="py-3 pr-4 font-medium">
                        {teamMap.get(row.team_id) ?? "Assigned Team"}
                      </td>
                      <td className="py-3 pr-4 text-[#8192A2]">
                        {eventMap.get(row.event_id) ?? "Event"}
                      </td>
                      <td className="py-3 pr-4 font-bold text-[#3A8DFF]">
                        {row.total_score}/100
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#8192A2]">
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
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <JudgeHistoryContent />
    </Suspense>
  );
}
