import { LogOut, Mail, ShieldCheck, Zap } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { ROLE_LABELS, type UserRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface RoleDashboardPlaceholderProps {
  role: UserRole;
  email: string;
}

export default function RoleDashboardPlaceholder({
  role,
  email,
}: RoleDashboardPlaceholderProps) {
  const roleLabel = ROLE_LABELS[role];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[#0B1020] px-4 py-8">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3A8DFF] to-[#8B5CF6]">
                <Zap className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight text-[#F0F4FF]">
                Event<span className="text-[#3A8DFF]">Sphere</span>
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-semibold text-[#C4B5FD]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#8B5CF6]" />
              {roleLabel}
            </span>
          </div>

          <div>
            <CardTitle>{roleLabel} Dashboard</CardTitle>
            <CardDescription className="mt-1">
              Authentication verified on the server for your assigned role.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="rounded-xl border border-[#1E2D4D] bg-[#0B1020]/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#8192A2]">
              Role
            </p>
            <p className="mt-1 text-base font-semibold text-[#F0F4FF]">
              {roleLabel}
            </p>
          </div>

          <div className="rounded-xl border border-[#1E2D4D] bg-[#0B1020]/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#8192A2]">
              Signed in email
            </p>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-[#F0F4FF] break-all">
              <Mail className="h-4 w-4 shrink-0 text-[#3A8DFF]" />
              <span>{email}</span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="border-t border-[#1E2D4D] pt-5">
          <form action={logoutAction} className="w-full">
            <Button type="submit" variant="destructive" className="w-full">
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
