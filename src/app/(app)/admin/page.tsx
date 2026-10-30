import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { percent } from "@/lib/utils";
import { Avatar, Badge, Card, CardHeader, Cover, PageHeader, StatCard, Table } from "@/components/ui";
import { BookIcon, ChartIcon, ClipboardIcon, UsersIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminPage() {
  await requireUserPage(["ADMIN"]);
  const { t, fmt } = await getI18n();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [byRole, courses, enrollments, completions, submissions, attempts, recentUsers, topCourses, weekly, attendance] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: true }),
    prisma.course.groupBy({ by: ["status"], _count: true }),
    prisma.enrollment.count(),
    prisma.enrollment.count({ where: { completedAt: { not: null } } }),
    prisma.submission.count({ where: { submittedAt: { gte: since } } }),
    prisma.quizAttempt.count({ where: { submittedAt: { gte: since } } }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.course.findMany({ include: { instructor: { select: { name: true } }, _count: { select: { enrollments: true } } }, orderBy: { enrollments: { _count: "desc" } }, take: 6 }),
    prisma.enrollment.findMany({ where: { enrolledAt: { gte: new Date(Date.now() - 8 * 7 * 86_400_000) } }, select: { enrolledAt: true } }),
    prisma.attendance.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (role: string) => byRole.find((r) => r.role === role)?._count ?? 0;
  const published = courses.find((c) => c.status === "PUBLISHED")?._count ?? 0;
  const att = (s: string) => attendance.find((a) => a.status === s)?._count ?? 0;
  const attRate = percent(att("PRESENT") + att("LATE"), att("PRESENT") + att("LATE") + att("ABSENT"));

  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = Date.now() - (7 - i) * 7 * 86_400_000;
    const start = end - 7 * 86_400_000;
    return weekly.filter((e) => e.enrolledAt.getTime() > start && e.enrolledAt.getTime() <= end).length;
  });
  const peak = Math.max(1, ...weeks);
  const bars = ["bg-mint", "bg-sky", "bg-butter", "bg-lilac"];

  return (
    <>
      <PageHeader title={t("nav.overview")} description={t("admin.subtitle")} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t("admin.learners")} value={count("STUDENT")} tone="mint" icon={<UsersIcon className="size-4" />} hint={t("admin.staffHint", { t: count("INSTRUCTOR"), p: count("PARENT") })} />
        <StatCard label={t("nav.coursesTerm")} value={courses.reduce((s, c) => s + c._count, 0)} tone="sky" icon={<BookIcon className="size-4" />} hint={t("dash.publishedN", { n: published })} />
        <StatCard label={t("admin.completion")} value={`${percent(completions, enrollments)}%`} tone="lilac" icon={<ChartIcon className="size-4" />} hint={t("admin.enrollmentsN", { n: enrollments })} />
        <StatCard label={t("mock.attendance")} value={`${attRate}%`} tone="butter" icon={<ClipboardIcon className="size-4" />} hint={t("admin.activity", { s: submissions, q: attempts })} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t("admin.weekly")} subtitle={t("admin.weeklySub")} />
          <div className="flex h-56 items-end gap-3 px-5 pt-4 pb-5">
            {weeks.map((v, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs font-bold">{v}</span>
                <div className={`w-full rounded-xl ${bars[i % bars.length]}`} style={{ height: `${Math.max(6, (v / peak) * 140)}px` }} title={String(v)} />
                <span className="text-[10px] text-faint">{i === 7 ? t("admin.thisWeek") : `-${7 - i}w`}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title={t("admin.newest")} action={<Link href="/admin/users" className="text-sm font-bold text-mint-ink">{t("admin.manage")}</Link>} />
          <ul className="divide-y divide-line">
            {recentUsers.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-5 py-2.5">
                <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{u.name}</div>
                  <div className="text-xs text-muted">{fmt.date(u.createdAt)}</div>
                </div>
                <Badge>{t(`role.${u.role}` as MessageKey)}</Badge>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="overflow-hidden lg:col-span-3">
          <CardHeader title={t("admin.top")} />
          <Table>
            <thead>
              <tr><th>{t("common.course")}</th><th>{t("role.INSTRUCTOR")}</th><th>{t("grades.status")}</th><th className="!text-end">{t("dash.students")}</th></tr>
            </thead>
            <tbody>
              {topCourses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/teach/${c.id}`} className="flex items-center gap-3 font-semibold hover:text-mint-ink">
                      <Cover color={c.coverColor} title={c.title} image={c.coverImage} className="size-9 shrink-0 rounded-lg" />
                      {c.title}
                    </Link>
                  </td>
                  <td className="text-muted">{c.instructor.name}</td>
                  <td><Badge tone={c.status === "PUBLISHED" ? "mint" : "butter"}>{t(`status.${c.status}` as MessageKey)}</Badge></td>
                  <td className="text-end font-bold">{c._count.enrollments}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>
    </>
  );
}
