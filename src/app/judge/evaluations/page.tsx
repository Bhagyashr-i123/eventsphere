import { Suspense } from "react";
import { connection } from "next/server";
import EvaluationWorkspace from "@/components/judge/EvaluationWorkspace";
import { lookupAssignedTeamAction } from "@/app/actions/judge";
import { requireRole } from "@/lib/auth-server";

interface JudgeEvaluationsPageProps {
  searchParams: Promise<{ code?: string }>;
}

async function JudgeEvaluationsContent({
  searchParams,
}: JudgeEvaluationsPageProps) {
  await connection();
  await requireRole("judge");

  const resolvedParams = await searchParams;
  const initialCode = (resolvedParams.code ?? "").trim().toUpperCase();

  let initialTeam = null;
  let initialError: string | null = null;

  if (initialCode) {
    const result = await lookupAssignedTeamAction(initialCode);
    if (result.ok && result.data) {
      initialTeam = result.data;
    } else if (!result.ok) {
      initialError = result.error;
    }
  }

  return (
    <EvaluationWorkspace
      initialCode={initialCode}
      initialTeam={initialTeam}
      initialError={initialError}
    />
  );
}

export default function JudgeEvaluationsPage({
  searchParams,
}: JudgeEvaluationsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#A1AEC2]">
          Loading evaluation workspace...
        </div>
      }
    >
      <JudgeEvaluationsContent searchParams={searchParams} />
    </Suspense>
  );
}
