import { Suspense } from "react";
import { connection } from "next/server";
import AdminEvaluationsClient from "@/components/admin/AdminEvaluationsClient";
import { fetchAdminEvaluationsAndResults } from "@/lib/admin-evaluations";
import { requireRole } from "@/lib/auth-server";

async function EvaluationsContent() {
  await connection();
  await requireRole("super_admin");

  const data = await fetchAdminEvaluationsAndResults();

  return (
    <AdminEvaluationsClient
      events={data.events}
      teamSummaries={data.teamSummaries}
      allEvaluations={data.allEvaluations}
      totalAssignedSlots={data.totalAssignedSlots}
      completedAssignedSlots={data.completedAssignedSlots}
    />
  );
}

export default function AdminEvaluationsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <EvaluationsContent />
    </Suspense>
  );
}
