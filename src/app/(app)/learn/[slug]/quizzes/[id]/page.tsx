import Link from "next/link";
import { notFound } from "next/navigation";
import { submitQuiz } from "@/actions/learn";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/form";
import { Badge, Card, CardHeader, LinkButton, Ring } from "@/components/ui";
import { CheckIcon } from "@/components/icons";

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<{ attempt?: string; take?: string }>;
}) {
  const { slug, id } = await params;
  const { attempt: attemptId, take } = await searchParams;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage, enrollment } = await requireCourseView(slug, user);
  const quiz = await prisma.quiz.findFirst({
    where: { id, courseId: course.id },
    include: { questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } } },
  });
  if (!quiz) notFound();
  const attempts = await prisma.quizAttempt.findMany({ where: { quizId: id, userId: user.id }, orderBy: { submittedAt: "desc" } });
  const remaining = quiz.maxAttempts - attempts.length;
  const review = attemptId ? attempts.find((a) => a.id === attemptId) : null;
  const answers: Record<string, string> = review ? JSON.parse(review.answers) : {};
  const taking = take === "1" && remaining > 0 && (enrollment || canManage);
  const letters = "ABCDEF";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-4">
        <Card className="p-6">
          <h2 className="font-display text-2xl font-extrabold">{quiz.title}</h2>
          {quiz.description && <p className="mt-1 text-muted">{quiz.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone="lilac">{t("quiz.questionsN", { n: quiz.questions.length })}</Badge>
            <Badge tone="mint">{t("quiz.pass", { n: quiz.passPercent })}</Badge>
            {quiz.dueAt && <Badge tone="butter">{fmt.dateTime(quiz.dueAt)}</Badge>}
          </div>
        </Card>

        {review && (
          <Card className={cn("flex items-center gap-5 p-5", review.percent >= quiz.passPercent ? "bg-mint-soft" : "bg-peach-soft")}>
            <Ring value={review.percent} size={80} tone={review.percent >= quiz.passPercent ? "mint" : "peach"} />
            <div>
              <div className="font-display text-xl font-extrabold">{review.percent >= quiz.passPercent ? t("quiz.passed") : t("quiz.failed")}</div>
              <div className="text-sm text-muted">{t("quiz.correctOf", { c: review.correct, n: review.total })}</div>
            </div>
          </Card>
        )}

        {taking ? (
          <form action={submitQuiz} className="space-y-4">
            <input type="hidden" name="quizId" value={quiz.id} />
            {quiz.questions.map((q, i) => (
              <Card key={q.id} className="p-5 sm:p-6">
                <fieldset>
                  <legend className="flex gap-3 font-semibold">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-lilac-soft text-sm font-bold text-lilac-ink">{i + 1}</span>
                    <span className="pt-0.5">{q.prompt}</span>
                  </legend>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, oi) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm transition hover:bg-soft has-[:checked]:border-mint has-[:checked]:bg-mint-soft">
                        <input type="radio" name={`q_${q.id}`} value={o.id} required className="peer sr-only" />
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-soft text-xs font-bold text-muted peer-checked:bg-mint peer-checked:text-on-mint">{letters[oi]}</span>
                        {o.text}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </Card>
            ))}
            <SubmitButton size="lg" pending={t("quiz.grading")}>{t("quiz.submit")}</SubmitButton>
          </form>
        ) : review ? (
          quiz.questions.map((q, i) => {
            const chosen = answers[q.id];
            const correct = q.options.some((o) => o.isCorrect && o.id === chosen);
            return (
              <Card key={q.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold"><span className="me-2 text-faint">{i + 1}.</span>{q.prompt}</p>
                  <Badge tone={correct ? "mint" : "peach"}>{correct ? t("quiz.correct") : t("quiz.incorrect")}</Badge>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {q.options.map((o) => (
                    <li key={o.id} className={cn("flex items-center justify-between rounded-xl border px-4 py-2", o.isCorrect ? "border-mint bg-mint-soft text-mint-ink" : o.id === chosen ? "border-peach bg-peach-soft text-peach-ink" : "border-line text-muted")}>
                      {o.text}
                      {o.id === chosen && <span className="text-xs font-semibold">{t("quiz.yourAnswer")}</span>}
                    </li>
                  ))}
                </ul>
                {q.explain && <p className="mt-3 rounded-xl bg-butter-soft px-4 py-3 text-sm text-butter-ink">💡 {q.explain}</p>}
              </Card>
            );
          })
        ) : (
          <Card className="p-10 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-lilac-soft text-lilac-ink"><CheckIcon className="size-7" /></span>
            {remaining > 0 && (enrollment || canManage) ? (
              <>
                <p className="mt-4 text-muted">{t("quiz.remaining", { n: remaining })}</p>
                <LinkButton href={`/learn/${slug}/quizzes/${quiz.id}?take=1`} className="mt-5" size="lg">{attempts.length ? t("quiz.retry") : t("quiz.start")}</LinkButton>
              </>
            ) : (
              <p className="mt-4 text-muted">{t("quiz.noAttempts")}</p>
            )}
          </Card>
        )}
      </div>

      <Card className="self-start">
        <CardHeader title={t("quiz.yourAttempts")} subtitle={t("quiz.attemptsUsed", { used: attempts.length, max: quiz.maxAttempts })} />
        {attempts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">{t("quiz.noneYet")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {attempts.map((a, i) => (
              <li key={a.id}>
                <Link href={`/learn/${slug}/quizzes/${quiz.id}?attempt=${a.id}`} className={cn("flex items-center justify-between px-5 py-3 text-sm hover:bg-soft", a.id === review?.id && "bg-mint-soft/50")}>
                  <span className="text-muted">#{attempts.length - i} · {fmt.relative(a.submittedAt)}</span>
                  <Badge tone={a.percent >= quiz.passPercent ? "mint" : "peach"}>{a.percent}%</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
