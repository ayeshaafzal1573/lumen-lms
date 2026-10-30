import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getDeadlines, getStudentReport } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { letterGrade } from "@/lib/utils";
import { DeadlineList } from "@/components/deadline-list";
import { Avatar, Badge, Card, CardHeader, Cover, PageHeader, Progress, Ring, Table } from "@/components/ui";
import { ArrowLeftIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Student report" };

/** Guardian view of one learner. Parents may only open children linked to them; admins can open anyone. */
export default async function ChildReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(["PARENT", "ADMIN"]);
  const { t, fmt } = await getI18n();
  if (user.role === "PARENT") {
    const link = await prisma.parentLink.findUnique({ where: { parentId_studentId: { parentId: user.id, studentId: id } } });
    if (!link) notFound();
  }
  const child = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, avatarUrl: true, lastSeenAt: true } });
  if (!child) notFound();
  const [report, deadlines] = await Promise.all([
    getStudentReport(child.id),
    getDeadlines(user, { from: new Date(Date.now() - 14 * 86_400_000), to: new Date(Date.now() + 21 * 86_400_000), subjectId: child.id }),
  ]);
  const avgs = report.courses.filter((c) => c.average !== null).map((c) => c.average!);
  const overall = avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null;

  return (
    <>
      <Link href="/dashboard" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeftIcon className="size-4" /> {t("nav.dashboard")}</Link>
      <PageHeader title={t("parent.reportTitle", { name: child.name })} description={t("parent.reportSub")} />
      <div className="mb-6 grid gap-4 sm:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-4 p-5">
          <Avatar name={child.name} src={child.avatarUrl} size="xl" />
          <div>
            <div className="font-display text-xl font-bold">{child.name}</div>
            <div className="text-sm text-muted">{child.email}</div>
            <div className="mt-2 text-xs text-muted">{t("parent.lastActive", { when: child.lastSeenAt ? fmt.relative(child.lastSeenAt) : "—" })}</div>
          </div>
        </Card>
        <Card className="grid grid-cols-2 items-center gap-4 p-5 text-center sm:grid-cols-4">
          <div><Ring value={report.attendance.pct ?? 0} size={72} label={report.attendance.pct === null ? "—" : undefined} /><div className="mt-1 text-xs text-muted">{t("mock.attendance")}</div></div>
          <div><Ring value={overall ?? 0} size={72} tone="sky" label={overall === null ? "—" : letterGrade(overall)} /><div className="mt-1 text-xs text-muted">{t("dash.average")}</div></div>
          <div><div className="font-display text-3xl font-extrabold text-peach-ink">{report.attendance.absent}</div><div className="text-xs text-muted">{t("att.ABSENT")}</div></div>
          <div><div className="font-display text-3xl font-extrabold text-butter-ink">{report.attendance.late}</div><div className="text-xs text-muted">{t("att.LATE")}</div></div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t("nav.coursesTerm")} />
          <Table>
            <thead>
              <tr>
                <th>{t("common.course")}</th>
                <th>{t("common.progress")}</th>
                <th>{t("mock.attendance")}</th>
                <th className="!text-end">{t("dash.average")}</th>
              </tr>
            </thead>
            <tbody>
              {report.courses.map((c) => (
                <tr key={c.course.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Cover color={c.course.coverColor} title={c.course.title} image={c.course.coverImage} className="size-10 shrink-0 rounded-xl" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{c.course.title}</div>
                        <div className="text-xs text-muted">{c.course.instructor.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="w-40"><div className="flex items-center gap-2"><Progress value={c.lessonPct} /><span className="text-xs">{c.lessonPct}%</span></div></td>
                  <td><Badge tone={c.attendance.pct !== null && c.attendance.pct < 75 ? "peach" : "mint"}>{c.attendance.pct === null ? "—" : `${c.attendance.pct}%`}</Badge></td>
                  <td className="text-end font-bold">{c.average === null ? "—" : `${c.average}% · ${letterGrade(c.average)}`}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("dash.upcoming")} />
            <DeadlineList items={deadlines.slice(0, 6)} empty={t("dash.nothingDue")} t={t} fmt={fmt} />
          </Card>
          <Card>
            <CardHeader title={t("parent.recentGrades")} />
            <ul className="divide-y divide-line">
              {report.recent.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">—</li>}
              {report.recent.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 truncate">{s.assignment.title}</span>
                  {s.score === null ? <Badge tone="sky">{t("status.awaiting")}</Badge> : <Badge tone="mint">{s.score}/{s.assignment.points}</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
