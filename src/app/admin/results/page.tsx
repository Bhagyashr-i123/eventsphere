import { Suspense } from "react";
import { connection } from "next/server";
import AdminResultsClient from "@/components/admin/AdminResultsClient";
import { fetchAdminEvaluationsAndResults } from "@/lib/admin-evaluations";
import { requireRole } from "@/lib/auth-server";

async function ResultsContent() {
  await connection();
  await requireRole("super_admin");

  const data = await fetchAdminEvaluationsAndResults();

  return (
    <AdminResultsClient
      events={data.events}
      teamSummaries={data.teamSummaries}
      recordedResults={data.recordedResults}
    />
  );
}

export default function AdminResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
