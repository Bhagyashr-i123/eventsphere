import { Suspense } from "react";
import { redirectAwayFromRetiredRoute } from "@/lib/auth-server";

async function TeamRedirect() {
  await redirectAwayFromRetiredRoute();
  return null;
}

export default function TeamRetiredPage() {
  return (
    <Suspense fallback={null}>
      <TeamRedirect />
    </Suspense>
  );
}
