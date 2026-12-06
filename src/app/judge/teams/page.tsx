import { Suspense } from "react";
import { connection } from "next/server";
import JudgeTeamsList from "@/components/judge/JudgeTeamsList";
import { requireRole } from "@/lib/auth-server";
import { fetchJudgeAssignedTeams } from "@/lib/judge-data";

async function JudgeTeamsContent() {
  await connection();
  await requireRole("judge");
  const teams = await fetchJudgeAssignedTeams();

  return <JudgeTeamsList teams={teams} />;
}

export default function JudgeTeamsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#8192A2]">
          Loading assigned teams...
        </div>
      }
    >
      <JudgeTeamsContent />
    </Suspense>
  );
}
