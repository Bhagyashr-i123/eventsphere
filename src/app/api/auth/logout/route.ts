import { NextRequest, NextResponse } from "next/server";
import { signOutServerAction } from "@/app/actions/auth";

export async function POST(request: NextRequest) {
  const result = await signOutServerAction();

  const response = NextResponse.json(
    result.ok ? { ok: true } : { ok: false, error: result.error },
    {
      status: result.ok ? 200 : 500,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );

  // Explicitly expire Supabase auth cookies on the response as a safeguard
  // in case the session was already stale or partially chunked.
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")) {
      response.cookies.set(cookie.name, "", {
        path: "/",
        expires: new Date(0),
        maxAge: 0,
      });
    }
  }

  return response;
}
