"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  LayoutDashboard, Calendar, Users, Trophy, Star, BarChart3,
  MessageSquare, Settings, LogOut, Zap, FileText, Loader2
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/client";

const adminNav = [
  { label: "Dashboard",      href: "/admin",              icon: LayoutDashboard },
  { label: "Events",         href: "/admin/events",        icon: Calendar },
  { label: "Teams",          href: "/admin/teams",         icon: Users },
  { label: "Judges",         href: "/admin/judges",        icon: Star },
  { label: "Evaluations",    href: "/admin/evaluations",   icon: BarChart3 },
  { label: "Results",        href: "/admin/results",       icon: Trophy },
  { label: "Audit Logs",     href: "/admin/audit",         icon: FileText },
  { label: "Settings",       href: "/admin/settings",      icon: Settings },
];

const judgeNav = [
  { label: "Dashboard",   href: "/judge",            icon: LayoutDashboard },
  { label: "Assigned Teams", href: "/judge/teams",   icon: Users },
  { label: "Evaluations", href: "/judge/evaluations", icon: Star },
  { label: "History",     href: "/judge/history",    icon: FileText },
];

const teamNav = [
  { label: "Dashboard",    href: "/team",             icon: LayoutDashboard },
  { label: "My Team",      href: "/team/profile",     icon: Users },
  { label: "Submission",   href: "/team/submission",  icon: FileText },
  { label: "Announcements",href: "/team/announcements",icon: Zap },
  { label: "Feedback",     href: "/team/feedback",    icon: MessageSquare },
  { label: "Results",      href: "/team/results",     icon: Trophy },
];

export default function Sidebar({ role }: { role: "admin" | "judge" | "team" }) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const nav = role === "admin" ? adminNav : role === "judge" ? judgeNav : teamNav;

  function handleLogout() {
    setLogoutError(null);
    startTransition(async () => {
      try {
        const browserSupabase = createClient();
        const { error: browserError } = await browserSupabase.auth.signOut();
        if (browserError) {
          setLogoutError(
            browserError.message || "Failed to sign out. Please try again."
          );
          return;
        }
        await logoutAction();
      } catch (err) {
        const digest =
          typeof err === "object" &&
          err !== null &&
          "digest" in err &&
          typeof err.digest === "string"
            ? err.digest
            : "";
        if (digest.startsWith("NEXT_REDIRECT")) {
          throw err;
        }
        setLogoutError(
          err instanceof Error
            ? err.message
            : "Failed to sign out. Please try again."
        );
      }
    });
  }

  return (
    <aside className="fixed top-0 left-0 h-full w-64 flex flex-col z-30"
      style={{ background: "var(--color-sidebar)", borderRight: "1px solid var(--color-border)" }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, var(--color-blue), var(--color-violet))" }}>
          <Zap size={18} className="text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
          Event<span style={{ color: "var(--color-blue)" }}>Sphere</span>
        </span>
      </div>

      {/* Role badge */}
      <div className="px-6 py-3">
        <span className="text-xs font-semibold uppercase tracking-widest px-2 py-1 rounded-full"
          style={{ color: "var(--color-blue)", background: "rgba(58,141,255,0.12)", border: "1px solid rgba(58,141,255,0.25)" }}>
          {role === "admin" ? "Admin Panel" : role === "judge" ? "Judge Panel" : "Team Panel"}
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {nav.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || (href !== "/admin" && href !== "/judge" && href !== "/team" && pathname.startsWith(href));
          return (
            <Link key={href} href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group"
              style={{
                color: active ? "var(--color-text)" : "var(--color-muted)",
                background: active ? "rgba(58,141,255,0.15)" : "transparent",
                borderLeft: active ? "2px solid var(--color-blue)" : "2px solid transparent",
              }}>
              <Icon size={16} style={{ color: active ? "var(--color-blue)" : undefined }} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 space-y-2" style={{ borderTop: "1px solid var(--color-border)" }}>
        {logoutError && (
          <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {logoutError}
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={isPending}
          aria-busy={isPending}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF] disabled:cursor-not-allowed disabled:opacity-60"
          style={{ color: "var(--color-muted)" }}
        >
          {isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <LogOut size={16} />
          )}
          {isPending ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </aside>
  );
}
