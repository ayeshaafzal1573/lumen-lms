import Link from "next/link";
import { deleteQuiz } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { ConfirmButton } from "@/components/form";
import { QuizBuilder } from "@/components/quiz-builder";
import { Badge, Card, CardHeader, EmptyState, IconTile } from "@/components/ui";
import { CheckIcon } from "@/components/icons";

export default async function TeachQuizzesPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const quizzes = await prisma.quiz.findMany({
    where: { courseId: course.id },
    orderBy: { createdAt: "asc" },
    include: { attempts: { select: { percent: true, userId: true } }, _count: { select: { questions: true } } },
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_500px]">
      <div className="space-y-3">
        {quizzes.length === 0 ? (
          <EmptyState icon={<CheckIcon />} title={t("quiz.empty")} description={t("quiz.emptyTeacher")} />
        ) : (
          quizzes.map((q) => {
            const takers = new Set(q.attempts.map((a) => a.userId)).size;
            const avg = q.attempts.length ? Math.round(q.attempts.reduce((s, a) => s + a.percent, 0) / q.attempts.length) : null;
            const passRate = q.attempts.length ? Math.round((q.attempts.filter((a) => a.percent >= q.passPercent).length / q.attempts.length) * 100) : null;
            return (
              <Card key={q.id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <IconTile tone="lilac"><CheckIcon /></IconTile>
                <Link href={`/learn/${course.slug}/quizzes/${q.id}`} className="min-w-0 flex-1">
                  <div className="truncate font-bold hover:text-mint-ink">{q.title}</div>
                  <div className="text-sm text-muted">{t("quiz.questionsN", { n: q._count.questions })} · {t("quiz.pass", { n: q.passPercent })}{q.dueAt && ` · ${fmt.date(q.dueAt)}`}</div>
                </Link>
                <div className="flex flex-wrap gap-1.5">
                  <Badge>{t("quiz.takers", { n: takers })}</Badge>
                  {avg !== null && <Badge tone="sky">{t("quiz.avg", { n: avg })}</Badge>}
                  {passRate !== null && <Badge tone={passRate >= 70 ? "mint" : "butter"}>{t("quiz.passRate", { n: passRate })}</Badge>}
                </div>
                <form action={deleteQuiz}>
                  <input type="hidden" name="quizId" value={q.id} />
                  <ConfirmButton message={t("quiz.deleteConfirm", { title: q.title })} className="text-xs font-semibold text-faint hover:text-peach-ink">{t("common.delete")}</ConfirmButton>
                </form>
              </Card>
            );
          })
        )}
      </div>
      <Card className="self-start">
        <CardHeader title={t("quiz.build")} subtitle={t("quiz.buildHint")} />
        <div className="p-5">
          <QuizBuilder key={quizzes.length} courseId={course.id} />
        </div>
      </Card>
    </div>
  );
}
