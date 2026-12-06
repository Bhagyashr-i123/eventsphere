import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUserRole, ROLE_ROUTES, type UserRole } from "@/lib/auth";

export interface AuthenticatedProfile {
  userId: string;
  email: string;
  fullName: string | null;
  role: UserRole;
}

export async function requireRole(
  expectedRole: UserRole
): Promise<AuthenticatedProfile> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, email, full_name")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    redirect("/login");
  }

  if (!isUserRole(profile.role)) {
    redirect("/login?reason=restricted");
  }

  if (profile.role !== expectedRole) {
    redirect(ROLE_ROUTES[profile.role]);
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    fullName: profile.full_name,
    role: profile.role,
  };
}

export async function redirectAwayFromRetiredRoute(): Promise<never> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !isUserRole(profile.role)) {
    redirect("/login?reason=restricted");
  }

  redirect(ROLE_ROUTES[profile.role]);
}
