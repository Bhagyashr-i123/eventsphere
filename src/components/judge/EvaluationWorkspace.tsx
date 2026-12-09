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
  dot: string;
}> = [
  {
    key: "innovation",
    label: "Innovation (0–25)",
    description: "Originality, creativity, and problem-solving novelty.",
    dot: "bg-[#8B5CF6]",
  },
  {
    key: "execution",
    label: "Execution (0–25)",
    description: "Technical implementation quality, completeness, and depth.",
    dot: "bg-[#22D3EE]",
  },
  {
    key: "presentation",
    label: "Presentation (0–25)",
    description: "Clarity of demo, communication, and architecture explanation.",
    dot: "bg-[#34D399]",
  },
  {
    key: "impact",
    label: "Impact (0–25)",
    description: "Practical usefulness, feasibility, and real-world value.",
    dot: "bg-[#FB7185]",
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
    <div className="space-y-6 text-[#F8FAFC]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Evaluation Workspace
          </h1>
          <p className="mt-1 text-sm text-[#A1AEC2]">
            Retrieve an assigned team using its unique team code and submit your
            evaluation scores.
          </p>
        </div>

        <Link href="/judge/teams">
          <Button variant="outline">
            <Users className="h-4 w-4 text-[#22D3EE]" />
            My Assigned Teams
          </Button>
        </Link>
      </div>

      <Card className="border-[#8B5CF6]/35">
        <CardHeader className="border-b border-[#2B3852]">
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4 text-[#22D3EE]" />
            Team Code Lookup
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <form
            onSubmit={handleLookup}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-2">
              <Label htmlFor="lookup-team-code">Unique Team Code *</Label>
              <Input
                id="lookup-team-code"
                required
                placeholder="Enter assigned team code (e.g. ES-A1B2)"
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
            <div className="es-dropdown-in flex items-center justify-between rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-4 py-3 text-sm text-[#FECDD3]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#FB7185]" />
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
        <div className="es-animate-in grid grid-cols-1 gap-6 xl:grid-cols-5">
          {/* Team brief */}
          <Card className="xl:col-span-2">
            <CardHeader className="border-b border-[#2B3852] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md border border-[#22D3EE]/35 bg-[#22D3EE]/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#67E8F9]">
                  {activeTeam.team_code}
                </span>
                <Badge
                  label={`Event: ${activeTeam.event_status}`}
                  variant={
                    activeTeam.event_status === "judging" ? "coral" : "muted"
                  }
                />
              </div>
              <CardTitle className="mt-2 text-xl font-bold text-[#F8FAFC]">
                {activeTeam.team_name}
              </CardTitle>
              <p className="text-xs font-medium text-[#A1AEC2]">
                Event: {activeTeam.event_name}
              </p>
            </CardHeader>

            <CardContent className="space-y-5 pt-5 text-sm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                  Team Leader
                </p>
                <p className="mt-1 font-semibold text-[#F8FAFC]">
                  {activeTeam.leader_name || "Not specified"}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-4">
                <p className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                  <FolderKanban className="h-4 w-4 text-[#22D3EE]" />
                  {activeTeam.project_title || "No project title set"}
                </p>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#CBD5E1]">
                  {activeTeam.project_description ||
                    "No project description provided."}
                </p>

                {isSafeHttpUrl(activeTeam.submission_url) && (
                  <div className="pt-2">
                    <a
                      href={activeTeam.submission_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:underline"
                    >
                      Open Submission Link
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1AEC2]">
                  Team Participants ({activeTeam.participants.length})
                </p>
                {activeTeam.participants.length === 0 ? (
                  <p className="mt-2 text-xs text-[#A1AEC2]">
                    No participant entries listed for this team.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {activeTeam.participants.map((participant, idx) => (
                      <li
                        key={`${participant.name}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-[#2B3852] bg-[#1C2740]/75 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-[#F8FAFC]">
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

          {/* Evaluation form */}
          <Card className="xl:col-span-3">
            <CardHeader className="border-b border-[#2B3852] pb-4">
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
                <div className="es-dropdown-in mb-5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/14 p-4 text-sm text-[#A7F3D0]">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                    <span>{submitSuccessMessage}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#6EE7B7]">
                    Recorded by PostgreSQL at{" "}
                    {new Date(submittedResult.submitted_at).toLocaleString()}.
                  </p>
                </div>
              )}

              {activeTeam.already_evaluated ? (
                <div className="space-y-4 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 p-5 text-sm">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" />
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">
                        Evaluation Submitted
                      </p>
                      <p className="mt-1 text-xs text-[#CBD5E1]">
                        You have already evaluated{" "}
                        <strong className="text-[#F8FAFC]">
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
                <div className="flex items-start gap-3 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/12 p-5 text-sm text-[#FDE68A]">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#FBBF24]" />
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">
                      Evaluation Currently Locked
                    </p>
                    <p className="mt-1 text-xs text-[#FDE68A]/90">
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
                    <div className="rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/14 px-4 py-3 text-sm text-[#FECDD3]">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {CRITERIA.map((criterion) => (
                      <div
                        key={criterion.key}
                        className="space-y-2 rounded-xl border border-[#2B3852] bg-[#1C2740]/75 p-4"
                      >
                        <Label
                          htmlFor={`score-${criterion.key}`}
                          className="flex items-center gap-2 text-[#F8FAFC]"
                        >
                          <span className={`h-2 w-2 rounded-full ${criterion.dot}`} />
                          {criterion.label} *
                        </Label>
                        <p className="text-xs text-[#A1AEC2]">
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

                  <div className="rounded-xl border border-[#8B5CF6]/40 bg-gradient-to-r from-[#8B5CF6]/18 to-[#22D3EE]/10 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                          Total Score Preview
                        </p>
                        <p className="mt-0.5 text-xs text-[#A1AEC2]">
                          Calculated on submission by PostgreSQL (
                          {previewCalculation.enteredCount}/4 criteria entered)
                        </p>
                      </div>
                      <p className="text-2xl font-bold tabular-nums text-[#F8FAFC]">
                        {previewCalculation.total}
                        <span className="text-sm font-medium text-[#A1AEC2]">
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
                      className="flex w-full rounded-xl border border-[#2B3852] bg-[#0B1020]/80 px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#A1AEC2]/60 transition-all focus-visible:border-[#8B5CF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/35 disabled:bg-[#080D19] disabled:opacity-60"
                    />
                  </div>

                  {isConfirming ? (
                    <div className="es-modal-in space-y-4 rounded-xl border border-[#FBBF24]/45 bg-[#FBBF24]/12 p-4">
                      <div>
                        <p className="text-sm font-semibold text-[#F8FAFC]">
                          Confirm Final Evaluation Submission
                        </p>
                        <p className="mt-1 text-xs text-[#FDE68A]">
                          Scores are immutable once submitted for{" "}
                          <strong>
                            {activeTeam.team_name} ({activeTeam.team_code})
                          </strong>
                          . Review your marks below before confirming:
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                        <div className="rounded-lg border border-[#2B3852] bg-[#151D31] p-2.5">
                          <span className="text-[#A1AEC2]">Innovation</span>
                          <p className="mt-0.5 font-bold tabular-nums text-[#F8FAFC]">
                            {scores.innovation}/25
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#2B3852] bg-[#151D31] p-2.5">
                          <span className="text-[#A1AEC2]">Execution</span>
                          <p className="mt-0.5 font-bold tabular-nums text-[#F8FAFC]">
                            {scores.execution}/25
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#2B3852] bg-[#151D31] p-2.5">
                          <span className="text-[#A1AEC2]">Presentation</span>
                          <p className="mt-0.5 font-bold tabular-nums text-[#F8FAFC]">
                            {scores.presentation}/25
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#2B3852] bg-[#151D31] p-2.5">
                          <span className="text-[#A1AEC2]">Impact</span>
                          <p className="mt-0.5 font-bold tabular-nums text-[#F8FAFC]">
                            {scores.impact}/25
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/18 p-2.5">
                          <span className="font-medium text-[#C4B5FD]">
                            Total Preview
                          </span>
                          <p className="mt-0.5 font-bold tabular-nums text-[#F8FAFC]">
                            {previewCalculation.total}/100
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#2B3852] bg-[#151D31] p-3 text-xs">
                        <span className="font-medium text-[#A1AEC2]">
                          Feedback &amp; Comments
                        </span>
                        <p className="mt-1 whitespace-pre-wrap text-[#F8FAFC]">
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
