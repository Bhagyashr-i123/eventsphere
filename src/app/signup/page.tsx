import { redirect } from "next/navigation";

export default function SignupPage() {
  redirect("/login?reason=signup_disabled");
}
