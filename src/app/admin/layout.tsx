import { Suspense } from "react";
import { connection } from "next/server";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { requireRole } from "@/lib/auth-server";

async function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  await connection();
  const profile = await requireRole("super_admin");

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      <Sidebar
        role="admin"
        userName={profile.fullName || profile.email}
        userEmail={profile.email}
      />
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <Topbar
          title=""
          breadcrumbs={[{ label: "EventSphere" }, { label: "Admin" }]}
          userName={profile.fullName || profile.email}
          userEmail={profile.email}
          userRole="Super Admin"
        />
        <main className="es-animate-in mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B1020] text-sm font-medium text-[#A1AEC2]">
          Verifying access...
        </div>
      }
    >
      <AdminAuthGuard>{children}</AdminAuthGuard>
    </Suspense>
  );
}
