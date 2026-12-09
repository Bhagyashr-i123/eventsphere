"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  BarChart3,
  Calendar,
  FileText,
  Gavel,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Star,
  Trophy,
  User,
  Users,
  X,
  Zap,
} from "lucide-react";
import { performSignOut } from "@/lib/auth-client";

const adminNav = [
  { label: "Dashboard",   href: "/admin",             icon: LayoutDashboard },
  { label: "Events",      href: "/admin/events",      icon: Calendar },
  { label: "Teams",       href: "/admin/teams",       icon: Users },
  { label: "Judges",      href: "/admin/judges",      icon: Gavel },
  { label: "Evaluations", href: "/admin/evaluations", icon: BarChart3 },
  { label: "Results",     href: "/admin/results",     icon: Trophy },
  { label: "Audit Logs",  href: "/admin/audit",       icon: FileText },
  { label: "Settings",    href: "/admin/settings",    icon: Settings },
];

const judgeNav = [
  { label: "Dashboard",      href: "/judge",             icon: LayoutDashboard },
  { label: "Assigned Teams", href: "/judge/teams",       icon: Users },
  { label: "Evaluations",    href: "/judge/evaluations", icon: Star },
  { label: "History",        href: "/judge/history",     icon: FileText },
];

const teamNav = [
  { label: "Dashboard",     href: "/team",               icon: LayoutDashboard },
  { label: "My Team",       href: "/team/profile",       icon: Users },
  { label: "Submission",    href: "/team/submission",    icon: FileText },
  { label: "Announcements", href: "/team/announcements", icon: Zap },
  { label: "Feedback",      href: "/team/feedback",      icon: MessageSquare },
  { label: "Results",       href: "/team/results",       icon: Trophy },
];

interface SidebarProps {
  role: "admin" | "judge" | "team";
  userName?: string;
  userEmail?: string;
}

export default function Sidebar({ role, userName, userEmail }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  const nav = role === "admin" ? adminNav : role === "judge" ? judgeNav : teamNav;
  const roleTitle =
    role === "admin" ? "Super Admin" : role === "judge" ? "Judge Portal" : "Team Portal";

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenForPath(null);
      }
    }
    if (mobileOpen) {
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }
  }, [mobileOpen]);

  function handleLogout() {
    setLogoutError(null);
    startTransition(async () => {
      const error = await performSignOut();
      if (error) {
        setLogoutError(error);
        return;
      }
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <>
      {/* Mobile drawer toggle button */}
      <button
        type="button"
        onClick={() => setOpenForPath(pathname)}
        aria-label="Open navigation menu"
        aria-expanded={mobileOpen}
        className="fixed left-4 top-3.5 z-30 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#2B3852] bg-[#151D31] text-[#F8FAFC] shadow-[0_4px_12px_rgba(4,7,17,0.5)] transition-colors hover:border-[#8B5CF6]/60 hover:bg-[#1C2740] lg:hidden"
      >
        <Menu size={17} />
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#040711]/70 backdrop-blur-xs lg:hidden"
          onClick={() => setOpenForPath(null)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-64 flex-col border-r border-[#2B3852]/80 bg-[#080D19] transition-transform duration-200 ease-out lg:z-30 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0 shadow-[12px_0_40px_rgba(4,7,17,0.75)]" : "-translate-x-full"
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-[#2B3852]/70 px-5 py-4.5">
          <Link
            href={role === "admin" ? "/admin" : role === "judge" ? "/judge" : "/team"}
            className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] text-white shadow-[0_4px_16px_rgba(139,92,246,0.45)]">
              <Zap size={17} />
            </div>
            <div>
              <span className="block text-[17px] font-bold leading-none tracking-tight text-[#F8FAFC]">
                Event
                <span className="bg-gradient-to-r from-[#A78BFA] to-[#22D3EE] bg-clip-text text-transparent">
                  Sphere
                </span>
              </span>
              <span className="mt-1 block text-[11px] font-medium text-[#A1AEC2]">
                Evaluation Suite
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setOpenForPath(null)}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#A1AEC2] hover:bg-[#1C2740] hover:text-[#F8FAFC] lg:hidden"
          >
            <X size={16} />
          </button>
        </div>

        {/* Workspace badge */}
        <div className="px-5 pt-4 pb-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/12 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE] shadow-[0_0_8px_#22D3EE]" />
            {roleTitle}
          </span>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Primary navigation">
          {nav.map(({ label, href, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/admin" &&
                href !== "/judge" &&
                href !== "/team" &&
                pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                  active
                    ? "border border-[#8B5CF6]/35 bg-gradient-to-r from-[#8B5CF6]/25 via-[#8B5CF6]/12 to-[#22D3EE]/10 font-semibold text-[#F8FAFC] shadow-[0_4px_16px_rgba(139,92,246,0.16)]"
                    : "border border-transparent font-medium text-[#A1AEC2] hover:bg-[#151D31] hover:text-[#F8FAFC]"
                }`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-[#8B5CF6] to-[#22D3EE]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  size={17}
                  className={`shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    active
                      ? "text-[#22D3EE]"
                      : "text-[#8391A8] group-hover:text-[#A78BFA]"
                  }`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User profile & Sign Out */}
        <div className="space-y-2.5 border-t border-[#2B3852]/70 bg-[#080D19] p-3">
          {(userName || userEmail) && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#2B3852] bg-[#151D31] px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6]/30 to-[#22D3EE]/20 text-[#C4B5FD] border border-[#8B5CF6]/30">
                <User size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                  {userName || roleTitle}
                </p>
                {userEmail && (
                  <p className="truncate text-[11px] text-[#A1AEC2]">
                    {userEmail}
                  </p>
                )}
              </div>
            </div>
          )}

          {logoutError && (
            <p className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 px-3 py-2 text-xs text-[#FDA4AF]">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isPending}
            aria-busy={isPending}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#2B3852] bg-[#151D31] px-3 py-2 text-xs font-semibold text-[#A1AEC2] transition-all duration-150 hover:border-[#FB7185]/45 hover:bg-[#FB7185]/14 hover:text-[#FDA4AF] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <LogOut size={14} />
            )}
            {isPending ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </aside>
    </>
  );
}
