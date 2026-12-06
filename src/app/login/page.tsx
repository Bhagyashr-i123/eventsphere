"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getHomeRouteForRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reasonBanner =
    reason === "signup_disabled"
      ? "Public sign-up is disabled. Accounts are created by an administrator."
      : reason === "restricted"
        ? "Your account does not have active Super Admin or Judge access. Contact an administrator if you need judge access."
        : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Please check your email and password."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (authError || !data.user) {
        const msg = authError?.message.toLowerCase() ?? "";
        if (
          authError?.status === 429 ||
          msg.includes("rate limit") ||
          msg.includes("too many")
        ) {
          setError("Too many sign-in attempts. Please wait a moment and try again.");
        } else {
          setError(
            "We couldn't sign you in. Please check your email and password, and make sure your account is confirmed."
          );
        }
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setError(
          "We couldn't load your account profile. Please try again or contact an administrator."
        );
        setLoading(false);
        return;
      }

      const destination = getHomeRouteForRole(profile.role);
      if (!destination) {
        await supabase.auth.signOut();
        setError(
          "Your account is not enabled for Super Admin or Judge access. Contact an administrator to activate your role."
        );
        setLoading(false);
        return;
      }

      router.replace(destination);
      router.refresh();
    } catch {
      setError("Something went wrong while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle>Welcome back</CardTitle>
        <CardDescription>
          Sign in with your email and password to open your dashboard
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {reasonBanner && !error && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#3A8DFF]/30 bg-[#3A8DFF]/10 px-3.5 py-3 text-sm text-[#F0F4FF]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3A8DFF]" />
              <span>{reasonBanner}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="login-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8192A2]" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8192A2]" />
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                className="pl-10 pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8192A2] transition-colors hover:text-[#F0F4FF]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Signing in...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-[#1E2D4D] pt-5">
        <p className="text-center text-xs text-[#8192A2]">
          Access is restricted to authorized Super Admins and Judges.
        </p>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#0B1020] px-4 py-8">
      {/* Subtle electric blue & violet ambient glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#3A8DFF]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-1/4 h-80 w-80 rounded-full bg-[#8B5CF6]/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3A8DFF] to-[#8B5CF6] shadow-lg shadow-[#3A8DFF]/25">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#F0F4FF]">
            Event<span className="text-[#3A8DFF]">Sphere</span>
          </span>
        </div>

        <Suspense
          fallback={
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#8192A2]">
                Loading sign-in form...
              </CardContent>
            </Card>
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
