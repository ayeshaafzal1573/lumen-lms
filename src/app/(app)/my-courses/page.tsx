import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { progressByCourse } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { CourseCard } from "@/components/course-card";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "My courses" };

export default async function MyCourses() {
  const user = await requireUserPage();
  const { t } = await getI18n();
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id },
    include: { course: { include: { instructor: { select: { name: true, avatarUrl: true } } } } },
    orderBy: { enrolledAt: "desc" },
  });
  const progress = await progressByCourse(user.id, enrollments.map((e) => e.courseId));
  const groups = [
    { label: t("my.inProgress"), list: enrollments.filter((e) => !e.completedAt) },
    { label: t("my.completed"), list: enrollments.filter((e) => e.completedAt) },
  ];

  return (
    <>
      <PageHeader title={t("nav.myCourses")} description={t("my.subtitle")} actions={<LinkButton href="/courses" variant="secondary">{t("my.findMore")}</LinkButton>} />
      {enrollments.length === 0 && <EmptyState title={t("dash.notEnrolled")} description={t("dash.notEnrolledHint")} action={<LinkButton href="/courses">{t("hero.browse")}</LinkButton>} />}
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.label} className="mb-10">
              <h2 className="mb-4 font-display text-lg font-bold">{g.label} <span className="text-muted">({g.list.length})</span></h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {g.list.map((e) => (
                  <CourseCard key={e.id} course={e.course} href={`/learn/${e.course.slug}`} progress={progress.get(e.courseId)?.pct ?? 0} t={t} />
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}
