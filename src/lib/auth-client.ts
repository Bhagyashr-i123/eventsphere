"use client";

import { signOutServerAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/client";

/**
 * Signs out the active user on both the server (clearing auth cookies)
 * and the browser client. Returns an error message on failure, or null on success.
 */
export async function performSignOut(): Promise<string | null> {
  try {
    const result = await signOutServerAction();
    if (!result.ok) {
      return result.error;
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
