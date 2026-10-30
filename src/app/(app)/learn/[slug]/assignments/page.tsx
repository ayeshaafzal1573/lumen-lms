import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { Badge, Card, EmptyState, IconTile, LinkButton } from "@/components/ui";
import { DocIcon } from "@/components/icons";

export default async function AssignmentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage } = await requireCourseView(slug, user);
  const assignments = await prisma.assignment.findMany({
    where: { courseId: course.id },
    orderBy: { dueAt: "asc" },
    include: { submissions: { where: { userId: user.id } }, _count: { select: { submissions: true } } },
  });
  const now = new Date();

  if (assignments.length === 0) {
    return <EmptyState icon={<DocIcon />} title={t("asg.empty")} description={canManage ? t("asg.emptyTeacher") : t("asg.emptyStudent")} action={canManage && <LinkButton href={`/teach/${course.id}/assignments`}>{t("asg.create")}</LinkButton>} />;
  }

  return (
    <div className="grid gap-3">
      {assignments.map((a) => {
        const sub = a.submissions[0];
        const status = canManage ? (
          <Badge tone="sky">{t("asg.submittedN", { n: a._count.submissions })}</Badge>
        ) : sub?.score != null ? (
          <Badge tone="mint">{sub.score}/{a.points}</Badge>
        ) : sub ? (
          <Badge tone="sky">{t("status.submitted")}</Badge>
        ) : a.dueAt < now ? (
          <Badge tone="peach">{t("status.missing")}</Badge>
        ) : (
          <Badge tone="butter">{t("asg.due", { when: fmt.relative(a.dueAt) })}</Badge>
        );
        return (
          <Link key={a.id} href={canManage ? `/teach/${course.id}/assignments/${a.id}` : `/learn/${slug}/assignments/${a.id}`}>
            <Card className="flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-float sm:p-5">
              <IconTile tone="sky"><DocIcon /></IconTile>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{a.title}</div>
                <div className="text-sm text-muted">{t("asg.dueOn", { date: fmt.dateTime(a.dueAt) })} · {t("asg.points", { n: a.points })}</div>
              </div>
              {status}
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
