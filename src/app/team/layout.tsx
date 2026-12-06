import { Suspense } from "react";
import { redirectAwayFromRetiredRoute } from "@/lib/auth-server";

async function TeamLayoutGuard() {
  await redirectAwayFromRetiredRoute();
  return null;
}

export default function TeamLayout() {
  return (
    <Suspense fallback={null}>
      <TeamLayoutGuard />
    </Suspense>
  );
}
