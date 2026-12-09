"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Signs out the active user via the dedicated /api/auth/logout route handler
 * (avoiding Next.js Server Action redirect/proxy mismatches) and clears the
 * browser client's local session state. Returns an error message on failure, or null on success.
 */
export async function performSignOut(): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? ((await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null)
      : null;

    if (!response.ok || payload?.ok === false) {
      return (
        payload?.error || "Failed to clear active session. Please try again."
      );
    }

    const browserSupabase = createClient();
    await browserSupabase.auth.signOut({ scope: "local" }).catch(() => {
      // Server cookies are already cleared; ignore non-fatal local cleanup error.
    });

    return null;
  } catch (err) {
    return err instanceof Error
      ? err.message
      : "Failed to sign out. Please try again.";
  }
}
