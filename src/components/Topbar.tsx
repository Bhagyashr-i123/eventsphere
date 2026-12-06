"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Loader2,
  LogOut,
  Search,
  User,
  X,
} from "lucide-react";
import { performSignOut } from "@/lib/auth-client";

export interface TopbarSearchTeam {
  team_id: string;
  team_name: string;
  team_code: string | null;
  project_title: string | null;
  event_name: string;
  event_status: string;
  is_evaluated: boolean;
}

interface TopbarProps {
  title: string;
  breadcrumbs?: { label: string; href?: string }[];
  userName?: string;
  userEmail?: string;
  userRole?: string;
  searchableTeams?: TopbarSearchTeam[];
}

type OpenPanel = "search" | "notifications" | "profile" | null;

export default function Topbar({
  title,
  breadcrumbs,
  userName,
  userEmail,
  userRole,
  searchableTeams,
}: TopbarProps) {
  const router = useRouter();
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLoggingOut, startLogoutTransition] = useTransition();

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenPanel(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenPanel(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (openPanel === "search") {
      searchInputRef.current?.focus();
    }
  }, [openPanel]);

  const matchingTeams = useMemo(() => {
    if (!searchableTeams) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableTeams.filter(
      (team) =>
        team.team_name.toLowerCase().includes(q) ||
        (team.project_title ?? "").toLowerCase().includes(q)
    );
  }, [searchableTeams, searchQuery]);

  function togglePanel(panel: Exclude<OpenPanel, null>) {
    setLogoutError(null);
    setOpenPanel((prev) => (prev === panel ? null : panel));
  }

  function handleLogout() {
    setLogoutError(null);
    startLogoutTransition(async () => {
      const error = await performSignOut();
      if (error) {
        setLogoutError(error);
        return;
      }
      setOpenPanel(null);
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <header
      className="sticky top-0 z-20 flex items-center justify-between px-6 py-4"
      style={{
        background: "rgba(11,16,32,0.85)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--color-border)",
      }}
    >
      {/* Left */}
      <div>
        {breadcrumbs && (
          <div
            className="mb-0.5 flex items-center gap-1.5 text-xs"
            style={{ color: "var(--color-muted)" }}
          >
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight size={12} />}
                <span
                  className={i === breadcrumbs.length - 1 ? "text-blue-400" : ""}
                >
                  {b.label}
                </span>
              </span>
            ))}
          </div>
        )}
        <h1
          className="text-xl font-semibold tracking-tight"
          style={{ color: "var(--color-text)" }}
        >
          {title}
        </h1>
      </div>

      {/* Right controls */}
      <div ref={containerRef} className="relative flex items-center gap-2.5">
        {/* Search */}
        <div className="relative flex items-center">
          {openPanel === "search" && (
            <div
              className="mr-2 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm"
              style={{
                background: "var(--color-card)",
                border: "1px solid var(--color-blue)",
              }}
            >
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assigned teams..."
                aria-label="Search assigned teams by team name or project title"
                className="w-44 bg-transparent text-sm outline-none sm:w-56"
                style={{ color: "var(--color-text)" }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                  style={{ color: "var(--color-muted)" }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => togglePanel("search")}
            aria-label={
              openPanel === "search"
                ? "Close assigned teams search"
                : "Open assigned teams search"
            }
            aria-expanded={openPanel === "search"}
            aria-haspopup="dialog"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
            style={{
              border:
                openPanel === "search"
                  ? "1px solid var(--color-blue)"
                  : "1px solid var(--color-border)",
              background:
                openPanel === "search"
                  ? "rgba(58,141,255,0.12)"
                  : "transparent",
            }}
          >
            <Search
              size={16}
              style={{
                color:
                  openPanel === "search"
                    ? "var(--color-blue)"
                    : "var(--color-muted)",
              }}
            />
          </button>

          {openPanel === "search" && (
            <div
              role="region"
              aria-label="Assigned team search results"
              className="absolute right-0 top-12 z-30 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#1E2D4D] bg-[#0F172A] shadow-2xl"
            >
              <div className="border-b border-[#1E2D4D] px-3.5 py-2.5 text-xs font-medium text-[#8192A2]">
                Assigned Teams Search
              </div>

              {!searchableTeams ? (
                <p className="px-4 py-4 text-xs text-[#8192A2]">
                  Search is available on assigned-team pages.
                </p>
              ) : searchableTeams.length === 0 ? (
                <p className="px-4 py-4 text-xs text-[#8192A2]">
                  No assigned teams yet.
                </p>
              ) : !searchQuery.trim() ? (
                <p className="px-4 py-4 text-xs text-[#8192A2]">
                  Type a team name or project title to search your{" "}
                  {searchableTeams.length} assigned{" "}
                  {searchableTeams.length === 1 ? "team" : "teams"}.
                </p>
              ) : matchingTeams.length === 0 ? (
                <p className="px-4 py-4 text-xs text-[#8192A2]">
                  No assigned teams match &ldquo;{searchQuery.trim()}&rdquo;.
                </p>
              ) : (
                <ul className="max-h-72 divide-y divide-[#1E2D4D] overflow-y-auto">
                  {matchingTeams.map((team) => {
                    const href = team.is_evaluated
                      ? "/judge/history"
                      : team.event_status === "judging" && team.team_code
                      ? `/judge/evaluations?code=${encodeURIComponent(
                          team.team_code
                        )}`
                      : "/judge/teams";

                    return (
                      <li key={team.team_id}>
                        <Link
                          href={href}
                          onClick={() => setOpenPanel(null)}
                          className="block px-4 py-3 transition-colors hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-[#F0F4FF]">
                              {team.team_name}
                            </span>
                            {team.team_code && (
                              <span className="shrink-0 rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#3A8DFF]">
                                {team.team_code}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#8192A2]">
                            {team.project_title || "No project title"}
                          </p>
                          <p className="mt-1 text-[11px] text-[#8192A2]/80">
                            {team.event_name} ·{" "}
                            {team.is_evaluated ? "Evaluated" : "Pending"}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => togglePanel("notifications")}
            aria-label="Notifications"
            aria-expanded={openPanel === "notifications"}
            aria-haspopup="true"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
            style={{
              border:
                openPanel === "notifications"
                  ? "1px solid var(--color-blue)"
                  : "1px solid var(--color-border)",
              background:
                openPanel === "notifications"
                  ? "rgba(58,141,255,0.12)"
                  : "transparent",
            }}
          >
            <Bell
              size={16}
              style={{
                color:
                  openPanel === "notifications"
                    ? "var(--color-blue)"
                    : "var(--color-muted)",
              }}
            />
          </button>

          {openPanel === "notifications" && (
            <div
              role="region"
              aria-label="Notifications panel"
              className="absolute right-0 top-12 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[#1E2D4D] bg-[#0F172A] shadow-2xl"
            >
              <div className="border-b border-[#1E2D4D] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#8192A2]">
                Notifications
              </div>
              <div className="px-4 py-6 text-center">
                <Bell className="mx-auto mb-2 h-5 w-5 text-[#8192A2]" />
                <p className="text-sm font-medium text-[#F0F4FF]">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs text-[#8192A2]">
                  You have no unread alerts or notifications.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Profile / Account menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => togglePanel("profile")}
            aria-label="Account menu"
            aria-expanded={openPanel === "profile"}
            aria-haspopup="menu"
            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF]"
            style={{
              background: "var(--color-card)",
              border:
                openPanel === "profile"
                  ? "1px solid var(--color-blue)"
                  : "1px solid var(--color-border)",
            }}
          >
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{
                background:
                  "linear-gradient(135deg, var(--color-blue), var(--color-violet))",
              }}
            >
              <User size={13} className="text-white" />
            </div>
            <div className="hidden sm:block">
              <p
                className="text-sm font-medium leading-none"
                style={{ color: "var(--color-text)" }}
              >
                {userName ?? "Admin"}
              </p>
              <p
                className="mt-0.5 text-xs"
                style={{ color: "var(--color-muted)" }}
              >
                {userRole ?? "Super Admin"}
              </p>
            </div>
            <ChevronDown
              size={14}
              className="hidden sm:block"
              style={{ color: "var(--color-muted)" }}
            />
          </button>

          {openPanel === "profile" && (
            <div
              role="menu"
              aria-label="Account options"
              className="absolute right-0 top-12 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-[#1E2D4D] bg-[#0F172A] p-2 shadow-2xl"
            >
              <div className="border-b border-[#1E2D4D] px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-[#F0F4FF]">
                  {userName ?? "User"}
                </p>
                {userEmail && (
                  <p className="mt-0.5 truncate text-xs text-[#8192A2]">
                    {userEmail}
                  </p>
                )}
                {userRole && (
                  <span className="mt-1.5 inline-block rounded-full border border-[#3A8DFF]/30 bg-[#3A8DFF]/10 px-2 py-0.5 text-[11px] font-medium text-[#3A8DFF]">
                    {userRole}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 pt-1.5">
                {logoutError && (
                  <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300">
                    {logoutError}
                  </p>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  aria-busy={isLoggingOut}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10 focus-visible:bg-red-500/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <LogOut size={15} />
                  )}
                  {isLoggingOut ? "Signing out..." : "Log Out"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
