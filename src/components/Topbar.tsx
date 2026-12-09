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
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#2B3852]/80 bg-[#0B1020]/82 py-3.5 pr-4 pl-16 backdrop-blur-xl sm:pr-6 lg:px-6">
      {/* Left: Breadcrumbs + Title */}
      <div className="min-w-0">
        {breadcrumbs && (
          <div className="flex items-center gap-1.5 text-xs text-[#A1AEC2]">
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5 truncate">
                {i > 0 && <ChevronRight size={12} className="text-[#4F6286]" />}
                <span
                  className={
                    i === breadcrumbs.length - 1
                      ? "font-semibold text-[#F8FAFC]"
                      : "font-medium"
                  }
                >
                  {b.label}
                </span>
              </span>
            ))}
          </div>
        )}
        {title && (
          <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight text-[#F8FAFC]">
            {title}
          </h1>
        )}
      </div>

      {/* Right controls */}
      <div ref={containerRef} className="relative flex items-center gap-2">
        {/* Search */}
        <div className="relative flex items-center">
          {openPanel === "search" && (
            <div className="es-dropdown-in mr-2 flex items-center gap-2 rounded-xl border border-[#8B5CF6] bg-[#151D31] px-3 py-1.5 text-sm shadow-[0_0_16px_rgba(139,92,246,0.22)]">
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assigned teams..."
                aria-label="Search assigned teams by team name or project title"
                className="w-36 bg-transparent text-sm text-[#F8FAFC] placeholder:text-[#A1AEC2]/65 outline-none sm:w-56"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="cursor-pointer rounded p-0.5 text-[#A1AEC2] hover:bg-[#1C2740] hover:text-[#F8FAFC]"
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
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
              openPanel === "search"
                ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/18 text-[#C4B5FD]"
                : "border-[#2B3852] bg-[#151D31] text-[#A1AEC2] hover:border-[#3D5075] hover:bg-[#1C2740] hover:text-[#F8FAFC]"
            }`}
          >
            <Search size={16} />
          </button>

          {openPanel === "search" && (
            <div
              role="region"
              aria-label="Assigned team search results"
              className="es-dropdown-in absolute right-0 top-11 z-30 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#2B3852] bg-[#1C2740] shadow-[0_18px_48px_rgba(4,7,17,0.65)]"
            >
              <div className="border-b border-[#2B3852] bg-[#151D31] px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                Assigned Teams Search
              </div>

              {!searchableTeams ? (
                <p className="px-4 py-4 text-xs text-[#A1AEC2]">
                  Search is available on assigned-team pages.
                </p>
              ) : searchableTeams.length === 0 ? (
                <p className="px-4 py-4 text-xs text-[#A1AEC2]">
                  No assigned teams yet.
                </p>
              ) : !searchQuery.trim() ? (
                <p className="px-4 py-4 text-xs text-[#A1AEC2]">
                  Type a team name or project title to search your{" "}
                  {searchableTeams.length} assigned{" "}
                  {searchableTeams.length === 1 ? "team" : "teams"}.
                </p>
              ) : matchingTeams.length === 0 ? (
                <p className="px-4 py-4 text-xs text-[#A1AEC2]">
                  No assigned teams match &ldquo;{searchQuery.trim()}&rdquo;.
                </p>
              ) : (
                <ul className="max-h-72 divide-y divide-[#2B3852] overflow-y-auto">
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
                          className="block px-4 py-3 transition-colors hover:bg-[#151D31] focus-visible:bg-[#151D31] focus-visible:outline-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {team.team_name}
                            </span>
                            {team.team_code && (
                              <span className="shrink-0 rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#67E8F9]">
                                {team.team_code}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#A1AEC2]">
                            {team.project_title || "No project title"}
                          </p>
                          <p className="mt-1 text-[11px] text-[#A1AEC2]">
                            {team.event_name} ·{" "}
                            <span
                              className={
                                team.is_evaluated
                                  ? "font-medium text-[#34D399]"
                                  : "font-medium text-[#FBBF24]"
                              }
                            >
                              {team.is_evaluated ? "Evaluated" : "Pending"}
                            </span>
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
            className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
              openPanel === "notifications"
                ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/18 text-[#C4B5FD]"
                : "border-[#2B3852] bg-[#151D31] text-[#A1AEC2] hover:border-[#3D5075] hover:bg-[#1C2740] hover:text-[#F8FAFC]"
            }`}
          >
            <Bell size={16} />
          </button>

          {openPanel === "notifications" && (
            <div
              role="region"
              aria-label="Notifications panel"
              className="es-dropdown-in absolute right-0 top-11 z-30 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#2B3852] bg-[#1C2740] shadow-[0_18px_48px_rgba(4,7,17,0.65)]"
            >
              <div className="border-b border-[#2B3852] bg-[#151D31] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                Notifications
              </div>
              <div className="px-4 py-7 text-center">
                <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl border border-[#2B3852] bg-[#151D31] text-[#22D3EE]">
                  <Bell className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs text-[#A1AEC2]">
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
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
              openPanel === "profile"
                ? "border-[#8B5CF6]/60 bg-[#1C2740]"
                : "border-[#2B3852] bg-[#151D31] hover:border-[#3D5075] hover:bg-[#1C2740]"
            }`}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] text-white shadow-[0_2px_10px_rgba(139,92,246,0.35)]">
              <User size={13} />
            </div>
            <div className="hidden sm:block">
              <p className="max-w-[140px] truncate text-xs font-semibold leading-none text-[#F8FAFC]">
                {userName ?? "Admin"}
              </p>
              <p className="mt-1 text-[11px] leading-none text-[#A1AEC2]">
                {userRole ?? "Super Admin"}
              </p>
            </div>
            <ChevronDown size={13} className="hidden text-[#A1AEC2] sm:block" />
          </button>

          {openPanel === "profile" && (
            <div
              role="menu"
              aria-label="Account options"
              className="es-dropdown-in absolute right-0 top-11 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#2B3852] bg-[#1C2740] p-2 shadow-[0_18px_48px_rgba(4,7,17,0.65)]"
            >
              <div className="border-b border-[#2B3852] px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                  {userName ?? "User"}
                </p>
                {userEmail && (
                  <p className="mt-0.5 truncate text-xs text-[#A1AEC2]">
                    {userEmail}
                  </p>
                )}
                {userRole && (
                  <span className="mt-2 inline-block rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-2 py-0.5 text-[11px] font-semibold text-[#C4B5FD]">
                    {userRole}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 pt-1.5">
                {logoutError && (
                  <p className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 px-2.5 py-1.5 text-xs text-[#FDA4AF]">
                    {logoutError}
                  </p>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  aria-busy={isLoggingOut}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#FDA4AF] transition-colors hover:bg-[#FB7185]/15 focus-visible:bg-[#FB7185]/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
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
