import { Suspense } from "react";
import { connection } from "next/server";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth-server";

async function SettingsContent() {
  await connection();
  const profile = await requireRole("super_admin");

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F0F4FF]">System Settings</h1>
        <p className="mt-1 text-sm text-[#8192A2]">
          Active security policies and system constraints for EventSphere.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Super Admin Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-[#8192A2]">
            Signed in as:{" "}
            <span className="font-medium text-[#F0F4FF]">{profile.email}</span>
          </p>
          <p className="text-[#8192A2]">
            Role:{" "}
            <span className="font-mono text-[#3A8DFF]">{profile.role}</span>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            Enforced Platform Guardrails
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm text-[#8192A2]">
          <p>• Active roles restricted to Super Admin and Judge only</p>
          <p>• Assignment-based judging scope enforced via Supabase RLS</p>
          <p>• Maximum of 4 participants per team enforced in UI and DB trigger</p>
          <p>• Server actions verify Super Admin role and validate inputs with Zod</p>
          <p>• Service-role key is never exposed to client components</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#1E2D4D] bg-[#131B2E]/60" />
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
