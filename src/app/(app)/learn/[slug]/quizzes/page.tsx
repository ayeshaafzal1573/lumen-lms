import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { Badge, Card, EmptyState, IconTile, LinkButton } from "@/components/ui";
import { CheckIcon } from "@/components/icons";

export default async function QuizzesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage } = await requireCourseView(slug, user);
  const quizzes = await prisma.quiz.findMany({
    where: { courseId: course.id },
    orderBy: { createdAt: "asc" },
    include: { attempts: { where: { userId: user.id } }, _count: { select: { questions: true } } },
  });

  if (quizzes.length === 0) {
    return <EmptyState icon={<CheckIcon />} title={t("quiz.empty")} description={canManage ? t("quiz.emptyTeacher") : t("quiz.emptyStudent")} action={canManage && <LinkButton href={`/teach/${course.id}/quizzes`}>{t("quiz.create")}</LinkButton>} />;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {quizzes.map((q) => {
        const best = q.attempts.length ? Math.max(...q.attempts.map((a) => a.percent)) : null;
        return (
          <Link key={q.id} href={`/learn/${slug}/quizzes/${q.id}`}>
            <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-float">
              <div className="flex items-start justify-between gap-3">
                <IconTile tone="lilac"><CheckIcon /></IconTile>
                {best === null ? <Badge tone="butter">{t("quiz.notAttempted")}</Badge> : <Badge tone={best >= q.passPercent ? "mint" : "peach"}>{t("quiz.best", { n: best })}</Badge>}
              </div>
              <h3 className="mt-4 font-display font-bold">{q.title}</h3>
              {q.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{q.description}</p>}
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge>{t("quiz.questionsN", { n: q._count.questions })}</Badge>
                <Badge>{t("quiz.pass", { n: q.passPercent })}</Badge>
                <Badge>{t("quiz.attemptsUsed", { used: q.attempts.length, max: q.maxAttempts })}</Badge>
                {q.dueAt && <Badge tone="butter">{fmt.date(q.dueAt)}</Badge>}
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
