import { Suspense } from "react";
import { redirectAwayFromRetiredRoute } from "@/lib/auth-server";

async function EventAdminRedirect() {
  await redirectAwayFromRetiredRoute();
  return null;
}

export default function EventAdminRetiredPage() {
  return (
    <Suspense fallback={null}>
      <EventAdminRedirect />
    </Suspense>
  );
}
