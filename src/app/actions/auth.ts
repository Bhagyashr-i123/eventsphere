"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LogoutActionResult =
  | { ok: true }
  | { ok: false; error: string };

async function clearSupabaseAuthCookies() {
  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")) {
      cookieStore.set(cookie.name, "", {
        path: "/",
        expires: new Date(0),
        maxAge: 0,
      });
    }
  }
}

export async function signOutServerAction(): Promise<LogoutActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "global" });

    if (error) {
      console.error("[auth] global signOut failed, falling back to local:", {
        code: error.code,
        message: error.message,
      });
      await supabase.auth.signOut({ scope: "local" });
    }

    await clearSupabaseAuthCookies();
    return { ok: true };
  } catch (err) {
    console.error("[auth] signOutServerAction error:", err);
    try {
      await clearSupabaseAuthCookies();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Failed to clear active session. Please try again.",
      };
    }
  }
}

export async function logoutAction() {
  const result = await signOutServerAction();
  if (!result.ok) {
    throw new Error(result.error);
  }
  redirect("/login");
}
