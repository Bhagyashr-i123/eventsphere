import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth-server";

async function RetiredAdminFeedbackRedirect() {
  await connection();
  await requireRole("super_admin");
  redirect("/admin/evaluations");
  return null;
}

export default function AdminFeedbackRedirectPage() {
  return (
    <Suspense fallback={null}>
      <RetiredAdminFeedbackRedirect />
    </Suspense>
  );
}
