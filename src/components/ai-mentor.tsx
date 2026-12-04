"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { Badge, Card, IconTile, buttonClass } from "@/components/ui";
import { AlertIcon, CheckIcon, ClockIcon, DocIcon, SparkIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

type PlanTask = { title: string; detail: string; minutes: number };
type Plan = { title: string; summary: string; tasks: PlanTask[] };
type Source = { title: string; courseTitle: string; href: string };
type Answer = {
  answer: string;
  weakTopics: { topic: string; reason: string }[];
  plan: Plan | null;
  sources: Source[];
  limitations: string[];
  proposalId: string | null;
  requiresConfirmation: boolean;
};

type ErrorKind = "unavailable" | "busy" | "timeout" | "rate" | "generic";
type Turn = { id: number; question: string; answer?: Answer; error?: ErrorKind; saved?: boolean; saveError?: "expired" | "generic" };

const ERROR_KEY = {
  unavailable: "mentor.error.unavailable",
  busy: "mentor.error.busy",
  timeout: "mentor.error.timeout",
  rate: "mentor.error.rate",
  generic: "mentor.error.generic",
} as const;

/**
 * Chat surface for the agent. It sends one question at a time, shows the structured answer as
 * plain text (never HTML), and keeps "saving a plan" a separate, explicit action.
 */
export function AiMentor({
  courses,
  role = "STUDENT",
}: {
  courses: { id: string; title: string }[];
  role?: "STUDENT" | "INSTRUCTOR" | "ADMIN" | "PARENT";
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [courseId, setCourseId] = useState("");
  const [pending, setPending] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const nextId = useRef(1);

  async function ask(question: string) {
    const message = question.trim();
    if (message.length < 2 || pending) return;
    const id = nextId.current++;
    setTurns((prev) => [...prev, { id, question: message }]);
    setInput("");
    setPending(true);
    try {
      const response = await fetch("/api/ai/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, ...(courseId ? { course_id: courseId } : {}) }),
      });
      if (response.ok) {
        const answer = (await response.json()) as Answer;
        setTurns((prev) => prev.map((turn) => (turn.id === id ? { ...turn, answer } : turn)));
      } else {
        // 503 covers both "no key configured" and "model busy", so read the code, not the status.
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        const error: ErrorKind =
          response.status === 503
            ? payload?.error === "ai_unavailable"
              ? "unavailable"
              : "busy"
            : response.status === 504
              ? "timeout"
              : response.status === 429
                ? "rate"
                : "generic";
        setTurns((prev) => prev.map((turn) => (turn.id === id ? { ...turn, error } : turn)));
      }
    } catch {
      setTurns((prev) => prev.map((turn) => (turn.id === id ? { ...turn, error: "generic" } : turn)));
    } finally {
      setPending(false);
    }
  }

  async function save(turn: Turn) {
    const proposalId = turn.answer?.proposalId;
    if (!proposalId || savingId !== null) return;
    setSavingId(turn.id);
    try {
      const response = await fetch("/api/ai/study-plans/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ proposal_id: proposalId }),
      });
      if (response.ok) {
        setTurns((prev) => prev.map((item) => (item.id === turn.id ? { ...item, saved: true } : item)));
        router.refresh();
      } else {
        const kind = response.status === 410 ? "expired" : "generic";
        setTurns((prev) => prev.map((item) => (item.id === turn.id ? { ...item, saveError: kind } : item)));
      }
    } catch {
      setTurns((prev) => prev.map((item) => (item.id === turn.id ? { ...item, saveError: "generic" } : item)));
    } finally {
      setSavingId(null);
    }
  }

  const isStudent = role === "STUDENT";
  const suggestions = isStudent
    ? [t("mentor.suggest1"), t("mentor.suggest2"), t("mentor.suggest3")]
    : [t("mentor.suggest.staff1"), t("mentor.suggest.staff2"), t("mentor.suggest.staff3")];

  return (
    <Card className="flex flex-col">
      <div className="flex-1 space-y-5 p-5" aria-live="polite">
        {turns.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line p-6 text-center">
            <div className="mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-mint-soft text-mint-ink">
              <SparkIcon />
            </div>
            <p className="text-sm text-muted">{isStudent ? t("mentor.empty") : t("mentor.empty.staff")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" className={buttonClass({ variant: "secondary", size: "sm" })} onClick={() => ask(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((turn) => (
          <div key={turn.id} className="space-y-3">
            <div className="ms-auto w-fit max-w-[85%] rounded-2xl bg-mint-soft px-4 py-2.5 text-sm font-medium text-mint-ink" dir="auto">
              {turn.question}
            </div>

            {!turn.answer && !turn.error && (
              <div className="flex items-center gap-2 text-sm text-muted">
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
                {t("mentor.thinking")}
              </div>
            )}

            {turn.error && (
              <div className="rounded-2xl bg-peach-soft p-4" role="alert">
                <div className="flex items-center gap-2 font-semibold text-peach-ink">
                  <AlertIcon className="size-4" />
                  {t("mentor.error.title")}
                </div>
                <p className="mt-1 text-sm text-peach-ink/90">{t(ERROR_KEY[turn.error])}</p>
                {turn.error !== "unavailable" && (
                  <button
                    type="button"
                    className={cn(buttonClass({ variant: "secondary", size: "sm" }), "mt-3")}
                    onClick={() => {
                      setTurns((prev) => prev.filter((item) => item.id !== turn.id));
                      void ask(turn.question);
                    }}
                  >
                    {t("mentor.error.retry")}
                  </button>
                )}
              </div>
            )}

            {turn.answer && (
              <div className="rounded-2xl border border-line bg-soft/60 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <IconTile tone="lilac" size="sm">
                    <SparkIcon className="size-4" />
                  </IconTile>
                  <Badge tone="lilac">{t("mentor.badge")}</Badge>
                </div>

                <p className="text-sm leading-relaxed whitespace-pre-line text-ink" dir="auto">
                  {turn.answer.answer}
                </p>

                {turn.answer.weakTopics.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-1.5 text-xs font-bold tracking-wide text-muted uppercase">
                      {isStudent ? t("mentor.weak.title") : t("mentor.focus.title")}
                    </div>
                    <ul className="space-y-1.5">
                      {turn.answer.weakTopics.map((topic) => (
                        <li key={topic.topic} className="rounded-xl bg-card px-3 py-2 text-sm">
                          <span className="font-semibold">{topic.topic}</span>
                          <span className="text-muted"> — {topic.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {turn.answer.plan && turn.answer.plan.tasks.length > 0 && (
                  <div className="mt-4 rounded-2xl bg-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold">{turn.answer.plan.title}</div>
                      <Badge tone="butter">
                        <ClockIcon className="size-3" />
                        {t("mentor.plan.total", { n: turn.answer.plan.tasks.reduce((sum, task) => sum + task.minutes, 0) })}
                      </Badge>
                    </div>
                    {turn.answer.plan.summary && <p className="mt-1 text-sm text-muted">{turn.answer.plan.summary}</p>}
                    <ol className="mt-3 space-y-2">
                      {turn.answer.plan.tasks.map((task, index) => (
                        <li key={`${task.title}-${index}`} className="flex gap-3 text-sm">
                          <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-mint-soft text-xs font-bold text-mint-ink">
                            {index + 1}
                          </span>
                          <span className="min-w-0">
                            <span className="font-semibold">{task.title}</span>
                            <span className="text-muted"> · {t("common.minutes", { n: task.minutes })}</span>
                            {task.detail && <span className="block text-muted">{task.detail}</span>}
                          </span>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {turn.saved ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-mint-soft px-3 py-2 text-sm font-semibold text-mint-ink">
                          <CheckIcon className="size-4" /> {t("mentor.plan.saved")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={buttonClass({ size: "sm" })}
                          disabled={savingId !== null}
                          onClick={() => void save(turn)}
                        >
                          {savingId === turn.id ? t("mentor.plan.saving") : t("mentor.plan.save")}
                        </button>
                      )}
                      <span className="text-xs text-muted">{t("mentor.confirm.note")}</span>
                    </div>
                    {turn.saveError && (
                      <p className="mt-2 text-sm font-medium text-peach-ink" role="alert">
                        {turn.saveError === "expired" ? t("mentor.error.expired") : t("mentor.error.generic")}
                      </p>
                    )}
                  </div>
                )}

                {turn.answer.sources.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-1.5 text-xs font-bold tracking-wide text-muted uppercase">{t("mentor.sources.title")}</div>
                    <ul className="space-y-1">
                      {turn.answer.sources.map((source) => (
                        <li key={source.href}>
                          <a href={source.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-mint-ink hover:underline">
                            <DocIcon className="size-4" /> {source.title}
                            <span className="font-normal text-muted">· {source.courseTitle}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {turn.answer.limitations.length > 0 && (
                  <div className="mt-4 rounded-xl bg-butter-soft px-3 py-2">
                    <div className="text-xs font-bold text-butter-ink uppercase">{t("mentor.limits.title")}</div>
                    <ul className="mt-1 space-y-0.5 text-sm text-butter-ink/90">
                      {turn.answer.limitations.map((limit) => (
                        <li key={limit}>{limit}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        className="border-t border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(input);
        }}
      >
        {courses.length > 0 && (
          <label className="mb-2 flex items-center gap-2 text-sm text-muted">
            <span className="shrink-0 font-semibold">{t("mentor.course")}</span>
            <select
              value={courseId}
              onChange={(event) => setCourseId(event.target.value)}
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-sm text-ink focus:border-mint focus:ring-4 focus:ring-mint/25 focus:outline-none"
            >
              <option value="">{t("mentor.allCourses")}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={isStudent ? t("mentor.placeholder") : t("mentor.placeholder.staff")}
            aria-label={isStudent ? t("mentor.placeholder") : t("mentor.placeholder.staff")}
            maxLength={1000}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-card px-3.5 text-sm text-ink placeholder:text-faint focus:border-mint focus:ring-4 focus:ring-mint/25 focus:outline-none"
          />
          <button type="submit" className={buttonClass()} disabled={pending || input.trim().length < 2}>
            {t("mentor.send")}
          </button>
        </div>
      </form>
    </Card>
  );
}
