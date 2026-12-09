import { Suspense } from "react";
import { connection } from "next/server";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth-server";

async function SettingsContent() {
  await connection();
  const profile = await requireRole("super_admin");

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          System Settings
        </h1>
        <p className="mt-1 text-sm text-[#A1AEC2]">
          Active security policies and system constraints for EventSphere.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle>Active Super Admin Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 pt-4 text-sm">
          <p className="text-[#A1AEC2]">
            Signed in as:{" "}
            <span className="font-semibold text-[#F8FAFC]">{profile.email}</span>
          </p>
          <p className="text-[#A1AEC2]">
            Role:{" "}
            <span className="rounded-md border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#C4B5FD]">
              {profile.role}
            </span>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#34D399]" />
            Enforced Platform Guardrails
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-4 text-sm text-[#CBD5E1]">
          {[
            "Active roles restricted to Super Admin and Judge only",
            "Assignment-based judging scope enforced via Supabase RLS",
            "Maximum of 4 participants per team enforced in UI and DB trigger",
            "Server actions verify Super Admin role and validate inputs with Zod",
            "Service-role key is never exposed to client components",
          ].map((rule) => (
            <p key={rule} className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
              <span>{rule}</span>
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-[#2B3852] bg-[#151D31]" />
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
