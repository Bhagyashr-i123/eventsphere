import { Suspense } from "react";
import { connection } from "next/server";
import Badge from "@/components/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";

async function AuditContent() {
  await connection();
  await requireRole("super_admin");

  const supabase = await createClient();

  const [{ data: logs, error: logsError }, { data: profiles, error: profilesError }] =
    await Promise.all([
      supabase
        .from("audit_logs")
        .select("id, user_id, action, entity, entity_id, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("profiles").select("id, email, full_name"),
    ]);

  if (logsError) throw new Error(logsError.message);
  if (profilesError) throw new Error(profilesError.message);

  const logRows = logs ?? [];
  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p.full_name ? `${p.full_name} (${p.email})` : p.email])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Audit Logs
        </h1>
        <p className="mt-1 text-sm text-[#A1AEC2]">
          Immutable system activity trail recorded in Supabase.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle>Activity Log ({logRows.length})</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {logRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#A1AEC2]">
              No audit log entries recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2B3852] text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                    <th className="py-3 pr-4">Actor</th>
                    <th className="py-3 pr-4">Action</th>
                    <th className="py-3 pr-4">Entity</th>
                    <th className="py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3852]/70">
                  {logRows.map((log) => (
                    <tr
                      key={log.id}
                      className="text-[#F8FAFC] transition-colors hover:bg-[#1C2740]/75"
                    >
                      <td className="py-3 pr-4 font-medium text-[#C4B5FD]">
                        {log.user_id
                          ? profileMap.get(log.user_id) ?? log.user_id
                          : "System"}
                      </td>
                      <td className="py-3 pr-4 font-medium">{log.action}</td>
                      <td className="py-3 pr-4">
                        <Badge label={log.entity || "system"} variant="muted" />
                      </td>
                      <td className="py-3 text-xs tabular-nums text-[#A1AEC2]">
                        {new Date(log.created_at).toLocaleString()}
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

export default function AdminAuditPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
      }
    >
      <AuditContent />
    </Suspense>
  );
}
