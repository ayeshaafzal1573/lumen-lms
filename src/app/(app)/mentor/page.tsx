import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import { AiMentor } from "@/components/ai-mentor";
import { Badge, Card, CardHeader, IconTile, PageHeader } from "@/components/ui";
import { ClockIcon, SparkIcon } from "@/components/icons";

export const metadata: Metadata = { title: "AI mentor" };

/**
 * AI agent for every role. The page only reads; every model call goes through /api/ai/mentor
 * (which enforces role scoping), and saving a study plan through /api/ai/study-plans/confirm.
 */
export default async function MentorPage() {
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const isStudent = user.role === "STUDENT";

  const [courses, plans] = await Promise.all([
    isStudent
      ? prisma.enrollment
          .findMany({
            where: { userId: user.id },
            select: { course: { select: { id: true, title: true } } },
            orderBy: { enrolledAt: "desc" },
            take: 12,
          })
          .then((rows) => rows.map((row) => row.course))
      : user.role === "INSTRUCTOR"
        ? prisma.course.findMany({
            where: { instructorId: user.id },
            select: { id: true, title: true },
            orderBy: { title: "asc" },
            take: 20,
          })
        :
          // Admins work institution-wide and guardians have no courses, so neither gets a picker.
          Promise.resolve([]),
    isStudent
      ? prisma.studyPlan.findMany({
          where: { userId: user.id, status: "SAVED" },
          orderBy: { savedAt: "desc" },
          take: 10,
          select: {
            id: true,
            title: true,
            summary: true,
            savedAt: true,
            tasks: { orderBy: { position: "asc" }, select: { id: true, title: true, detail: true, minutes: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const subtitle = isStudent ? t("mentor.subtitle") : t("mentor.subtitle.staff");

  return (
    <>
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <SparkIcon className="size-4" /> {t("mentor.badge")}
          </span>
        }
        title={t("mentor.title")}
        description={subtitle}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className={isStudent ? "lg:col-span-2" : "lg:col-span-3"}>
          <AiMentor courses={courses} role={user.role} />
        </div>

        {isStudent && (
          <div className="space-y-6">
            <Card className="bg-lilac-soft p-5">
              <div className="flex items-center gap-2 font-bold text-lilac-ink">
                <IconTile tone="lilac" size="sm">
                  <SparkIcon className="size-4" />
                </IconTile>
                {t("mentor.confirm.note")}
              </div>
            </Card>

            <Card>
              <CardHeader
                title={t("mentor.saved.title")}
                icon={
                  <IconTile tone="mint" size="sm">
                    <ClockIcon className="size-4" />
                  </IconTile>
                }
              />
              {plans.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted">{t("mentor.saved.empty")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {plans.map((plan) => (
                    <li key={plan.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold">{plan.title}</div>
                          <div className="text-xs text-muted">
                            {plan.savedAt ? t("mentor.saved.at", { when: fmt.relative(plan.savedAt) }) : ""}
                          </div>
                        </div>
                        <Badge tone="mint">
                          {t("common.minutes", { n: plan.tasks.reduce((sum, task) => sum + task.minutes, 0) })}
                        </Badge>
                      </div>
                      <ul className="mt-2 space-y-1">
                        {plan.tasks.map((task) => (
                          <li key={task.id} className="flex items-baseline gap-2 text-sm">
                            <span className="size-1.5 shrink-0 rounded-full bg-mint" aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{task.title}</span>
                            <span className="shrink-0 text-xs text-muted">{t("common.minutes", { n: task.minutes })}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      {!isStudent && (
        <Card className="mt-6 bg-lilac-soft p-5">
          <p className="text-sm text-lilac-ink">
            {t("mentor.badge")} ·{" "}
            <Link href="/dashboard" className="font-bold underline-offset-2 hover:underline">
              {t("nav.dashboard")}
            </Link>
          </p>
        </Card>
      )}
    </>
  );
}
