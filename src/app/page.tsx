import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getHomeRouteForRole } from "@/lib/auth";

async function RootRedirect() {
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

  const destination = getHomeRouteForRole(profile?.role);
  if (!destination) {
    redirect("/login?reason=restricted");
  }

  redirect(destination);
  return null;
}

function RootFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1020] px-4">
      <div className="flex items-center gap-3 text-[#A1AEC2]">
        <Zap className="h-5 w-5 animate-pulse text-[#8B5CF6]" />
        <span className="text-sm font-medium">Loading EventSphere...</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<RootFallback />}>
      <RootRedirect />
    </Suspense>
  );
}
