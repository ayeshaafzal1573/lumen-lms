"use client";

import { useState } from "react";
import { createQuiz } from "@/actions/teach";
import { ActionForm, SubmitButton } from "@/components/form";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { useI18n } from "@/components/i18n-provider";

type Draft = { prompt: string; explain: string; options: string[]; correct: number };

const blank = (): Draft => ({ prompt: "", explain: "", options: ["", "", "", ""], correct: 0 });

/** Builds a multiple-choice quiz client-side and submits the questions as JSON. */
export function QuizBuilder({ courseId }: { courseId: string }) {
  const { t } = useI18n();
  const [questions, setQuestions] = useState<Draft[]>([blank()]);
  const update = (i: number, patch: Partial<Draft>) => setQuestions((qs) => qs.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  return (
    <ActionForm action={createQuiz} className="space-y-4">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("qb.title")} className="sm:col-span-2">
          <Input name="title" required maxLength={160} />
        </Field>
        <Field label={t("qb.description")} className="sm:col-span-2">
          <Input name="description" maxLength={2000} placeholder={t("qb.descriptionPh")} />
        </Field>
        <Field label={t("qb.attempts")}>
          <Input name="maxAttempts" type="number" min={1} max={20} defaultValue={3} required />
        </Field>
        <Field label={t("qb.passMark")}>
          <Input name="passPercent" type="number" min={0} max={100} defaultValue={60} required />
        </Field>
        <Field label={t("qb.due")} className="sm:col-span-2">
          <Input name="dueAt" type="datetime-local" />
        </Field>
      </div>

      {questions.map((q, i) => (
        <div key={i} className="rounded-2xl border border-line bg-soft/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-bold">{t("qb.question", { n: i + 1 })}</span>
            {questions.length > 1 && (
              <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, idx) => idx !== i))} className="text-xs font-semibold text-faint hover:text-peach-ink">
                {t("qb.remove")}
              </button>
            )}
          </div>
          <Textarea value={q.prompt} onChange={(e) => update(i, { prompt: e.target.value })} placeholder={t("qb.prompt")} rows={2} className="min-h-0" aria-label={t("qb.question", { n: i + 1 })} />
          <div className="mt-3 space-y-2">
            {q.options.map((opt, oi) => (
              <div key={oi} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`correct-${i}`}
                  checked={q.correct === oi}
                  onChange={() => update(i, { correct: oi })}
                  className="size-4 accent-[var(--mint-ink)]"
                  aria-label={t("qb.markCorrect")}
                />
                <Input
                  value={opt}
                  onChange={(e) => update(i, { options: q.options.map((o, idx) => (idx === oi ? e.target.value : o)) })}
                  placeholder={t("qb.option", { n: oi + 1 })}
                  className={q.correct === oi ? "h-10 border-mint bg-mint-soft" : "h-10"}
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => update(i, { options: q.options.filter((_, idx) => idx !== oi), correct: q.correct >= oi && q.correct > 0 ? q.correct - 1 : q.correct })}
                    className="px-1 text-faint hover:text-peach-ink"
                    aria-label={t("qb.remove")}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between">
            {q.options.length < 6 ? (
              <button type="button" onClick={() => update(i, { options: [...q.options, ""] })} className="text-xs font-bold text-mint-ink">
                + {t("qb.addOption")}
              </button>
            ) : <span />}
            <span className="text-xs text-faint">{t("qb.correctHint")}</span>
          </div>
          <Input value={q.explain} onChange={(e) => update(i, { explain: e.target.value })} placeholder={t("qb.explain")} className="mt-3 h-10" />
        </div>
      ))}

      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={() => setQuestions((qs) => [...qs, blank()])}>
          + {t("qb.addQuestion")}
        </Button>
        <SubmitButton pending={t("common.posting")}>{t("qb.publish")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
