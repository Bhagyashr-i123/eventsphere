import { Suspense } from "react";
import { connection } from "next/server";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { requireRole } from "@/lib/auth-server";

async function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  await connection();
  const profile = await requireRole("super_admin");

  return (
    <div className="flex min-h-screen" style={{ background: "var(--color-bg)" }}>
      <Sidebar role="admin" />
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <Topbar
          title=""
          breadcrumbs={[{ label: "EventSphere" }, { label: "Admin" }]}
          userName={profile.fullName || profile.email}
          userEmail={profile.email}
          userRole="Super Admin"
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B1020] text-sm text-[#8192A2]">
          Verifying access...
        </div>
      }
    >
      <AdminAuthGuard>{children}</AdminAuthGuard>
    </Suspense>
  );
}
