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
        <h1 className="text-2xl font-bold text-[#F0F4FF]">Audit Logs</h1>
        <p className="mt-1 text-sm text-[#8192A2]">
          System activity trail recorded in Supabase.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity Log ({logRows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {logRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#8192A2]">
              No audit log entries recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2D4D] text-xs uppercase text-[#8192A2]">
                    <th className="py-3 pr-4">Actor</th>
                    <th className="py-3 pr-4">Action</th>
                    <th className="py-3 pr-4">Entity</th>
                    <th className="py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2D4D]">
                  {logRows.map((log) => (
                    <tr key={log.id} className="text-[#F0F4FF]">
                      <td className="py-3 pr-4 text-[#3A8DFF]">
                        {log.user_id
                          ? profileMap.get(log.user_id) ?? log.user_id
                          : "System"}
                      </td>
                      <td className="py-3 pr-4">{log.action}</td>
                      <td className="py-3 pr-4">
                        <Badge label={log.entity || "system"} variant="muted" />
                      </td>
                      <td className="py-3 text-xs text-[#8192A2]">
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
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <AuditContent />
    </Suspense>
  );
}
