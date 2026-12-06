import { Suspense } from "react";
import { redirectAwayFromRetiredRoute } from "@/lib/auth-server";

async function TeamProfileRedirect() {
  await redirectAwayFromRetiredRoute();
  return null;
}

export default function TeamProfileRetiredPage() {
  return (
    <Suspense fallback={null}>
      <TeamProfileRedirect />
    </Suspense>
  );
}
