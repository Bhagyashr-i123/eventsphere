import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { isUserRole, ROLE_ROUTES } from "@/lib/auth";

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value)
          );
        },
      },
    }
  );

  const { pathname } = request.nextUrl;

  if (pathname === "/api/auth/logout") {
    return response;
  }

  // Always use getUser() on the server to revalidate the session and refresh cookies.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (pathname === "/login") {
      return response;
    }
    if (pathname === "/signup") {
      return redirectWithCookies(
        new URL("/login?reason=signup_disabled", request.url),
        response
      );
    }
    return redirectWithCookies(new URL("/login", request.url), response);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  // Block legacy roles (e.g. team_leader, event_admin) or missing profiles
  // from accessing any protected dashboard without causing a redirect loop.
  if (!profile || !isUserRole(profile.role)) {
    if (pathname === "/login") {
      return response;
    }
    return redirectWithCookies(
      new URL("/login?reason=restricted", request.url),
      response
    );
  }

  const roleHome = ROLE_ROUTES[profile.role];

  if (pathname === "/login" || pathname === "/signup" || pathname === "/") {
    return redirectWithCookies(new URL(roleHome, request.url), response);
  }

  if (
    profile.role === "super_admin" &&
    (pathname.startsWith("/judge") ||
      pathname.startsWith("/event-admin") ||
      pathname.startsWith("/team"))
  ) {
    return redirectWithCookies(new URL("/admin", request.url), response);
  }

  if (
    profile.role === "judge" &&
    (pathname.startsWith("/admin") ||
      pathname.startsWith("/event-admin") ||
      pathname.startsWith("/team"))
  ) {
    return redirectWithCookies(new URL("/judge", request.url), response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
