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
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      <Sidebar
        role="judge"
        userName={profile.fullName || profile.email}
        userEmail={profile.email}
      />
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <Topbar
          title=""
          breadcrumbs={[{ label: "EventSphere" }, { label: "Judge" }]}
          userName={profile.fullName || profile.email}
          userEmail={profile.email}
          userRole="Judge"
          searchableTeams={searchableTeams}
        />
        <main className="es-animate-in mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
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
        <div className="flex min-h-screen items-center justify-center bg-[#0B1020] text-sm font-medium text-[#A1AEC2]">
          Verifying access...
        </div>
      }
    >
      <JudgeAuthGuard>{children}</JudgeAuthGuard>
    </Suspense>
  );
}
