"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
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
    <Card className="border-[#2B3852] bg-[#151D31]/82 backdrop-blur-xl shadow-[0_24px_64px_rgba(4,7,17,0.72),0_0_0_1px_rgba(139,92,246,0.14)]">
      <CardHeader className="space-y-1.5 pb-4">
        <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#67E8F9]">
          <Sparkles className="h-3 w-3" />
          Secure Portal Access
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Welcome back
        </CardTitle>
        <CardDescription className="text-sm text-[#A1AEC2]">
          Sign in with your administrator or judge credentials to continue
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {reasonBanner && !error && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-3.5 py-3 text-sm text-[#CFFAFE]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
              <span>{reasonBanner}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="login-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1AEC2]" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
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
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1AEC2]" />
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
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[#A1AEC2] transition-colors hover:text-[#F8FAFC]"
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
              className="flex items-start gap-2.5 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-3.5 py-3 text-sm text-[#FECDD3]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FB7185]" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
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

      <CardFooter className="justify-center rounded-b-2xl border-t border-[#2B3852] bg-[#080D19]/60 py-4">
        <p className="text-center text-xs text-[#A1AEC2]">
          Access is restricted to authorized Super Admins and Judges.
        </p>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#0B1020] lg:flex-row">
      {/* Global ambient glows */}
      <div
        className="es-float-orb pointer-events-none absolute -top-32 right-[12%] h-96 w-96 rounded-full bg-[#8B5CF6]/18 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="es-float-orb pointer-events-none absolute -bottom-32 right-[4%] h-80 w-80 rounded-full bg-[#22D3EE]/14 blur-3xl"
        aria-hidden="true"
      />

      {/* Left vibrant visual column */}
      <div className="relative flex flex-col justify-between overflow-hidden border-b border-[#2B3852]/70 bg-gradient-to-br from-[#080D19] via-[#131838] to-[#0D213B] px-6 py-8 text-[#F8FAFC] sm:px-10 lg:w-[52%] lg:border-r lg:border-b-0 lg:px-14 lg:py-12">
        <div
          className="es-float-orb pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#8B5CF6]/28 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="es-float-orb pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-[#22D3EE]/22 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FB7185]/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: "radial-gradient(#94A3B8 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
          aria-hidden="true"
        />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] text-white shadow-[0_6px_22px_rgba(139,92,246,0.5)]">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-xl font-bold tracking-tight text-[#F8FAFC]">
              Event
              <span className="bg-gradient-to-r from-[#A78BFA] to-[#22D3EE] bg-clip-text text-transparent">
                Sphere
              </span>
            </span>
            <span className="block text-xs text-[#A1AEC2]">
              Event Judging &amp; Evaluation Platform
            </span>
          </div>
        </div>

        {/* Center showcase illustration */}
        <div className="relative z-10 my-8 hidden space-y-8 lg:block">
          <div className="space-y-3.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-medium text-[#DDD6FE]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
              Live Event Judging &amp; Evaluation System
            </span>
            <h1 className="max-w-xl text-3xl font-bold leading-tight tracking-tight text-[#F8FAFC] xl:text-4xl">
              Streamline Event Judging and Evaluations with{" "}
              <span className="bg-gradient-to-r from-[#A78BFA] via-[#22D3EE] to-[#34D399] bg-clip-text text-transparent">
                Precision and Transparency.
              </span>
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#A1AEC2]">
              Manage events, organize participants, assign judges, evaluate
              submissions, and calculate scores through a centralized evaluation
              platform. Ensure structured assessments, transparent scoring, and
              accurate results.
            </p>
          </div>

          {/* Abstract interactive evaluation rubric preview */}
          <div className="max-w-md rounded-2xl border border-[#2B3852] bg-[#151D31]/80 p-5 backdrop-blur-md shadow-[0_20px_50px_rgba(4,7,17,0.55)]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1AEC2]">
                <Layers className="h-3.5 w-3.5 text-[#22D3EE]" />
                Configurable 4-Criteria Rubric
              </div>
              <span className="rounded-full border border-[#34D399]/35 bg-[#34D399]/14 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7B7]">
                0–100 Scale
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                {
                  name: "Innovation",
                  cap: "0–25 pts",
                  accent: "bg-[#8B5CF6]",
                  bar: "from-[#8B5CF6] to-[#A78BFA]",
                  w: "w-[88%]",
                },
                {
                  name: "Execution",
                  cap: "0–25 pts",
                  accent: "bg-[#22D3EE]",
                  bar: "from-[#22D3EE] to-[#67E8F9]",
                  w: "w-[92%]",
                },
                {
                  name: "Presentation",
                  cap: "0–25 pts",
                  accent: "bg-[#34D399]",
                  bar: "from-[#34D399] to-[#6EE7B7]",
                  w: "w-[80%]",
                },
                {
                  name: "Impact",
                  cap: "0–25 pts",
                  accent: "bg-[#FB7185]",
                  bar: "from-[#FB7185] to-[#FDA4AF]",
                  w: "w-[84%]",
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="space-y-2 rounded-xl border border-[#2B3852] bg-[#1C2740]/80 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${item.accent}`} />
                      <span className="font-medium text-[#F8FAFC]">{item.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#A1AEC2]">
                      {item.cap}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#080D19]">
                    <div
                      className={`es-bar-grow h-full rounded-full bg-gradient-to-r ${item.bar} ${item.w}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#2B3852] pt-3.5 text-xs text-[#A1AEC2]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#8B5CF6]" />
                Role-isolated workspaces
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />
                Server-verified scores
              </span>
            </div>
          </div>
        </div>

        <p className="relative z-10 hidden text-xs text-[#A1AEC2]/70 lg:block">
          EventSphere · Event Judging &amp; Evaluation Platform
        </p>
      </div>

      {/* Right login column */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:w-[48%]">
        <div className="es-animate-in w-full max-w-md space-y-5">
          <Suspense
            fallback={
              <Card className="border-[#2B3852] bg-[#151D31]">
                <CardContent className="py-10 text-center text-sm text-[#A1AEC2]">
                  Loading sign-in form...
                </CardContent>
              </Card>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
