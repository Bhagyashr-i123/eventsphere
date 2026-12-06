"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Lock,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import Badge from "@/components/Badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  lookupAssignedTeamAction,
  submitAssignedEvaluationAction,
  type LookedUpAssignedTeam,
  type SubmittedEvaluationSummary,
} from "@/app/actions/judge";

interface EvaluationWorkspaceProps {
  initialCode?: string;
  initialTeam?: LookedUpAssignedTeam | null;
  initialError?: string | null;
}

interface ScoreFields {
  innovation: string;
  execution: string;
  presentation: string;
  impact: string;
  comments: string;
}

const EMPTY_SCORES: ScoreFields = {
  innovation: "",
  execution: "",
  presentation: "",
  impact: "",
  comments: "",
};

const CRITERIA: Array<{
  key: keyof Pick<
    ScoreFields,
    "innovation" | "execution" | "presentation" | "impact"
  >;
  label: string;
  description: string;
}> = [
  {
    key: "innovation",
    label: "Innovation (0–25)",
    description: "Originality, creativity, and problem-solving novelty.",
  },
  {
    key: "execution",
    label: "Execution (0–25)",
    description: "Technical implementation quality, completeness, and depth.",
  },
  {
    key: "presentation",
    label: "Presentation (0–25)",
    description: "Clarity of demo, communication, and architecture explanation.",
  },
  {
    key: "impact",
    label: "Impact (0–25)",
    description: "Practical usefulness, feasibility, and real-world value.",
  },
];

function parseCriterionScore(
  raw: string,
  label: string
): { valid: true; value: number } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: `${label} is required.` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { valid: false, error: `${label} must be a valid number.` };
  }
  if (num < 0 || num > 25) {
    return { valid: false, error: `${label} must be between 0 and 25.` };
  }
  if (Math.round(num * 100) !== num * 100) {
    return {
      valid: false,
      error: `${label} can have at most 2 decimal places.`,
    };
  }
  return { valid: true, value: num };
}

function isSafeHttpUrl(url: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export default function EvaluationWorkspace({
  initialCode = "",
  initialTeam = null,
  initialError = null,
}: EvaluationWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [codeInput, setCodeInput] = useState(initialCode);
  const [activeTeam, setActiveTeam] = useState<LookedUpAssignedTeam | null>(
    initialTeam
  );
  const [lookupError, setLookupError] = useState<string | null>(initialError);

  const [scores, setScores] = useState<ScoreFields>(EMPTY_SCORES);
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [submittedResult, setSubmittedResult] =
    useState<SubmittedEvaluationSummary | null>(null);
  const [submitSuccessMessage, setSubmitSuccessMessage] = useState<
    string | null
  >(null);

  const previewCalculation = useMemo(() => {
    const vals = [
      scores.innovation,
      scores.execution,
      scores.presentation,
      scores.impact,
    ].map((raw) => {
      const t = raw.trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 && n <= 25 ? n : null;
    });

    const enteredCount = vals.filter((v) => v !== null).length;
    const sum = vals.reduce<number>((acc, v) => acc + (v ?? 0), 0);
    return {
      enteredCount,
      total: Math.round(sum * 100) / 100,
    };
  }, [scores]);

  function handleLookup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLookupError(null);
    setFormError(null);
    setIsConfirming(false);
    setSubmittedResult(null);
    setSubmitSuccessMessage(null);

    const normalized = codeInput.trim().toUpperCase();
    if (!normalized) {
      setActiveTeam(null);
      setLookupError("Please enter a team code.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await lookupAssignedTeamAction(normalized);
        if (!result.ok || !result.data) {
          setActiveTeam(null);
          setLookupError(
            result.ok
              ? "Team not found or is not assigned to you."
              : result.error
          );
          return;
        }

        setActiveTeam(result.data);
        setScores(EMPTY_SCORES);
        setCodeInput(result.data.team_code);
      } catch (err) {
        setActiveTeam(null);
        setLookupError(
          err instanceof Error
            ? err.message
            : "Team lookup failed. Please refresh and try again."
        );
      }
    });
  }

  function validateAllScores():
    | {
        valid: true;
        innovation: number;
        execution: number;
        presentation: number;
        impact: number;
      }
    | { valid: false; error: string } {
    const c1 = parseCriterionScore(scores.innovation, "Innovation");
    if (!c1.valid) return c1;
    const c2 = parseCriterionScore(scores.execution, "Execution");
    if (!c2.valid) return c2;
    const c3 = parseCriterionScore(scores.presentation, "Presentation");
    if (!c3.valid) return c3;
    const c4 = parseCriterionScore(scores.impact, "Impact");
    if (!c4.valid) return c4;

    return {
      valid: true,
      innovation: c1.value,
      execution: c2.value,
      presentation: c3.value,
      impact: c4.value,
    };
  }

  function handleReviewBeforeSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!activeTeam || !activeTeam.can_evaluate) {
      setFormError("This team cannot be evaluated right now.");
      return;
    }

    const validated = validateAllScores();
    if (!validated.valid) {
      setFormError(validated.error);
      return;
    }

    setIsConfirming(true);
  }

  function handleConfirmSubmit() {
    if (!activeTeam || !activeTeam.can_evaluate) return;
    setFormError(null);

    const validated = validateAllScores();
    if (!validated.valid) {
      setFormError(validated.error);
      setIsConfirming(false);
      return;
    }

    startTransition(async () => {
      try {
        const result = await submitAssignedEvaluationAction({
          code: activeTeam.team_code,
          score_innovation: validated.innovation,
          score_execution: validated.execution,
          score_presentation: validated.presentation,
          score_impact: validated.impact,
          comments: scores.comments,
        });

        if (!result.ok || !result.data) {
          setFormError(
            result.ok ? "Evaluation submission failed." : result.error
          );
          setIsConfirming(false);
          return;
        }

        setSubmittedResult(result.data);
        setSubmitSuccessMessage(result.message);
        setIsConfirming(false);
        setActiveTeam((prev) =>
          prev
            ? {
                ...prev,
                already_evaluated: true,
                can_evaluate: false,
              }
            : null
        );
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : "Submission request failed. Please refresh and try again."
        );
        setIsConfirming(false);
      }
    });
  }

  return (
    <div className="space-y-6 text-[#F0F4FF]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Evaluation Workspace</h1>
          <p className="mt-1 text-sm text-[#8192A2]">
            Retrieve an assigned team using its unique team code and submit your
            evaluation scores.
          </p>
        </div>

        <Link href="/judge/teams">
          <Button variant="outline">
            <Users className="h-4 w-4" />
            My Assigned Teams
          </Button>
        </Link>
      </div>

      <Card className="border-[#3A8DFF]/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Search className="h-5 w-5 text-[#3A8DFF]" />
            Team Code Lookup
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleLookup}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-2">
              <Label htmlFor="lookup-team-code">Unique Team Code *</Label>
              <Input
                id="lookup-team-code"
                required
                placeholder="Enter assigned team code"
                className="font-mono uppercase"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              />
            </div>

            <Button type="submit" disabled={isPending}>
              <Search className="h-4 w-4" />
              {isPending ? "Looking up..." : "Retrieve Team"}
            </Button>
          </form>

          {lookupError && (
            <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{lookupError}</span>
              </div>
              <button
                type="button"
                onClick={() => setLookupError(null)}
                className="ml-4 cursor-pointer opacity-75 hover:opacity-100"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {activeTeam && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <Card className="xl:col-span-2">
            <CardHeader className="border-b border-[#1E2D4D] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded border border-[#3A8DFF]/40 bg-[#3A8DFF]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#3A8DFF]">
                  {activeTeam.team_code}
                </span>
                <Badge
                  label={`Event: ${activeTeam.event_status}`}
                  variant={
                    activeTeam.event_status === "judging" ? "violet" : "muted"
                  }
                />
              </div>
              <CardTitle className="mt-2 text-xl">
                {activeTeam.team_name}
              </CardTitle>
              <p className="text-xs text-[#8192A2]">
                Event: {activeTeam.event_name}
              </p>
            </CardHeader>

            <CardContent className="space-y-5 pt-5 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8192A2]">
                  Team Leader
                </p>
                <p className="mt-1 font-medium text-[#F0F4FF]">
                  {activeTeam.leader_name || "Not specified"}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/50 p-4">
                <p className="flex items-center gap-2 font-semibold text-[#F0F4FF]">
                  <FolderKanban className="h-4 w-4 text-[#8B5CF6]" />
                  {activeTeam.project_title || "No project title set"}
                </p>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#8192A2]">
                  {activeTeam.project_description ||
                    "No project description provided."}
                </p>

                {isSafeHttpUrl(activeTeam.submission_url) && (
                  <div className="pt-2">
                    <a
                      href={activeTeam.submission_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A8DFF] hover:underline"
                    >
                      Open Submission Link
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8192A2]">
                  Team Participants ({activeTeam.participants.length})
                </p>
                {activeTeam.participants.length === 0 ? (
                  <p className="mt-2 text-xs text-[#8192A2]">
                    No participant entries listed for this team.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {activeTeam.participants.map((participant, idx) => (
                      <li
                        key={`${participant.name}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[#1E2D4D] bg-[#0B1020]/40 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-[#F0F4FF]">
                          {participant.name}
                        </span>
                        <Badge
                          label={participant.role_in_team || "Member"}
                          variant="muted"
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="xl:col-span-3">
            <CardHeader className="border-b border-[#1E2D4D] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">Project Evaluation</CardTitle>
                <Badge
                  label={
                    activeTeam.already_evaluated
                      ? "Evaluated"
                      : activeTeam.can_evaluate
                      ? "Open for Judging"
                      : "Locked"
                  }
                  variant={
                    activeTeam.already_evaluated
                      ? "green"
                      : activeTeam.can_evaluate
                      ? "violet"
                      : "muted"
                  }
                />
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              {submitSuccessMessage && submittedResult && (
                <div className="mb-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{submitSuccessMessage}</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-200/80">
                    Recorded by PostgreSQL at{" "}
                    {new Date(submittedResult.submitted_at).toLocaleString()}.
                  </p>
                </div>
              )}

              {activeTeam.already_evaluated ? (
                <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    <div>
                      <p className="font-semibold text-[#F0F4FF]">
                        Evaluation Submitted
                      </p>
                      <p className="mt-1 text-xs text-[#8192A2]">
                        You have already evaluated{" "}
                        <strong className="text-[#F0F4FF]">
                          {activeTeam.team_name}
                        </strong>
                        . Duplicate evaluations are blocked to preserve scoring
                        integrity.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href="/judge/history">
                      <Button size="sm" variant="secondary">
                        View Evaluation History
                      </Button>
                    </Link>
                    <Link href="/judge">
                      <Button size="sm" variant="outline">
                        Back to Dashboard
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : !activeTeam.can_evaluate ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">Evaluation Currently Locked</p>
                    <p className="mt-1 text-xs text-amber-200/80">
                      Scores can only be submitted while the event status is{" "}
                      <span className="font-mono font-semibold">judging</span>{" "}
                      (current status:{" "}
                      <span className="font-mono font-semibold">
                        {activeTeam.event_status}
                      </span>
                      ).
                    </p>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleReviewBeforeSubmit}
                  className="space-y-5"
                >
                  {formError && (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {CRITERIA.map((criterion) => (
                      <div
                        key={criterion.key}
                        className="space-y-1.5 rounded-xl border border-[#1E2D4D] bg-[#0B1020]/50 p-3.5"
                      >
                        <Label htmlFor={`score-${criterion.key}`}>
                          {criterion.label} *
                        </Label>
                        <p className="text-xs text-[#8192A2]">
                          {criterion.description}
                        </p>
                        <Input
                          id={`score-${criterion.key}`}
                          type="number"
                          required
                          min={0}
                          max={25}
                          step="0.5"
                          placeholder="0 – 25"
                          disabled={isPending || isConfirming}
                          value={scores[criterion.key]}
                          onChange={(e) =>
                            setScores((prev) => ({
                              ...prev,
                              [criterion.key]: e.target.value,
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-[#3A8DFF]/30 bg-[#3A8DFF]/10 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#3A8DFF]">
                          Total Score Preview
                        </p>
                        <p className="text-xs text-[#8192A2]">
                          Calculated on submission by PostgreSQL (
                          {previewCalculation.enteredCount}/4 criteria entered)
                        </p>
                      </div>
                      <p className="text-2xl font-bold tabular-nums text-[#F0F4FF]">
                        {previewCalculation.total}
                        <span className="text-sm font-normal text-[#8192A2]">
                          {" "}
                          / 100
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="eval-comments">
                      Feedback &amp; Comments (Optional)
                    </Label>
                    <textarea
                      id="eval-comments"
                      rows={4}
                      maxLength={2000}
                      disabled={isPending || isConfirming}
                      placeholder="Provide constructive technical and presentation feedback..."
                      value={scores.comments}
                      onChange={(e) =>
                        setScores((prev) => ({
                          ...prev,
                          comments: e.target.value,
                        }))
                      }
                      className="flex w-full rounded-xl border border-[#1E2D4D] bg-[#0B1020]/70 px-3.5 py-2.5 text-sm text-[#F0F4FF] placeholder:text-[#8192A2]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A8DFF] disabled:opacity-50"
                    />
                  </div>

                  {isConfirming ? (
                    <div className="space-y-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                      <div>
                        <p className="text-sm font-semibold text-amber-200">
                          Confirm Final Evaluation Submission
                        </p>
                        <p className="mt-1 text-xs text-amber-200/80">
                          Scores are immutable once submitted for{" "}
                          <strong>
                            {activeTeam.team_name} ({activeTeam.team_code})
                          </strong>
                          . Review your marks below before confirming:
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                        <div className="rounded-lg bg-[#0B1020]/70 p-2.5">
                          <span className="text-[#8192A2]">Innovation</span>
                          <p className="mt-0.5 font-bold text-[#F0F4FF]">
                            {scores.innovation}/25
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#0B1020]/70 p-2.5">
                          <span className="text-[#8192A2]">Execution</span>
                          <p className="mt-0.5 font-bold text-[#F0F4FF]">
                            {scores.execution}/25
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#0B1020]/70 p-2.5">
                          <span className="text-[#8192A2]">Presentation</span>
                          <p className="mt-0.5 font-bold text-[#F0F4FF]">
                            {scores.presentation}/25
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#0B1020]/70 p-2.5">
                          <span className="text-[#8192A2]">Impact</span>
                          <p className="mt-0.5 font-bold text-[#F0F4FF]">
                            {scores.impact}/25
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#3A8DFF]/40 bg-[#3A8DFF]/15 p-2.5">
                          <span className="text-[#3A8DFF]">Total Preview</span>
                          <p className="mt-0.5 font-bold text-[#F0F4FF]">
                            {previewCalculation.total}/100
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg bg-[#0B1020]/70 p-2.5 text-xs">
                        <span className="text-[#8192A2]">
                          Feedback &amp; Comments
                        </span>
                        <p className="mt-0.5 whitespace-pre-wrap text-[#F0F4FF]">
                          {scores.comments.trim() || "No feedback provided"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => setIsConfirming(false)}
                        >
                          Back to Edit
                        </Button>
                        <Button
                          type="button"
                          disabled={isPending}
                          onClick={handleConfirmSubmit}
                        >
                          <Send className="h-4 w-4" />
                          {isPending
                            ? "Submitting..."
                            : "Confirm & Submit Evaluation"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end pt-2">
                      <Button type="submit" disabled={isPending}>
                        <Send className="h-4 w-4" />
                        Review &amp; Submit Evaluation
                      </Button>
                    </div>
                  )}
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
