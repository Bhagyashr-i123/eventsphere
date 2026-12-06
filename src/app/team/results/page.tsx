import { Suspense } from "react";
import { redirectAwayFromRetiredRoute } from "@/lib/auth-server";

async function TeamResultsRedirect() {
  await redirectAwayFromRetiredRoute();
  return null;
}

export default function TeamResultsRetiredPage() {
  return (
    <Suspense fallback={null}>
      <TeamResultsRedirect />
    </Suspense>
  );
}
