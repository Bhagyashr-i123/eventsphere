import { Suspense } from "react";
import { connection } from "next/server";
import Sidebar from "@/components/Sidebar";
import Topbar, { type TopbarSearchTeam } from "@/components/Topbar";
import { requireRole } from "@/lib/auth-server";
import { fetchJudgeAssignedTeams } from "@/lib/judge-data";

async function JudgeAuthGuard({ children }: { children: React.ReactNode }) {
  await connection();
  const profile = await requireRole("judge");
  const assignedTeams = await fetchJudgeAssignedTeams();

  const searchableTeams: TopbarSearchTeam[] = assignedTeams.map((team) => ({
    team_id: team.team_id,
    team_name: team.team_name,
    team_code: team.team_code,
    project_title: team.project_title,
    event_name: team.event_name,
    event_status: team.event_status,
    is_evaluated: team.is_evaluated,
  }));

  return (
    <div className="flex min-h-screen" style={{ background: "var(--color-bg)" }}>
      <Sidebar role="judge" />
      <div className="ml-64 flex min-h-screen flex-1 flex-col">
        <Topbar
          title=""
          breadcrumbs={[{ label: "EventSphere" }, { label: "Judge" }]}
          userName={profile.fullName || profile.email}
          userEmail={profile.email}
          userRole="Judge"
          searchableTeams={searchableTeams}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

export default function JudgeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B1020] text-sm text-[#8192A2]">
          Verifying access...
        </div>
      }
    >
      <JudgeAuthGuard>{children}</JudgeAuthGuard>
    </Suspense>
  );
}
