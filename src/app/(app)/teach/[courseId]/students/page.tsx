import Link from "next/link";
import { nudgeStudent, removeStudent } from "@/actions/teach";
import { requireUserPage } from "@/lib/auth/user";
import { getGradebook, requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "@/components/form";
import { Avatar, Badge, Button, Card, EmptyState, Progress, StatCard, Table } from "@/components/ui";
import { AlertIcon, CheckIcon, ClipboardIcon, UsersIcon } from "@/components/icons";

export default async function StudentsPage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ filter?: string }> }) {
  const { courseId } = await params;
  const { filter } = await searchParams;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const { rows } = await getGradebook(course.id);
  const atRisk = rows.filter((r) => r.atRisk && !r.completedAt);
  const shown = filter === "risk" ? atRisk : rows;
  const avgProgress = rows.length ? Math.round(rows.reduce((s, r) => s + r.lessonPct, 0) / rows.length) : 0;
  const attRows = rows.filter((r) => r.attendance.pct !== null);
  const avgAttendance = attRows.length ? Math.round(attRows.reduce((s, r) => s + r.attendance.pct!, 0) / attRows.length) : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t("dash.enrolled")} value={rows.length} tone="mint" icon={<UsersIcon className="size-4" />} />
        <StatCard label={t("dash.avgCompletion")} value={`${avgProgress}%`} tone="sky" icon={<CheckIcon className="size-4" />} />
        <StatCard label={t("mock.attendance")} value={avgAttendance === null ? "—" : `${avgAttendance}%`} tone="butter" icon={<ClipboardIcon className="size-4" />} />
        <StatCard label={t("dash.atRisk")} value={<span className={atRisk.length ? "text-peach-ink" : ""}>{atRisk.length}</span>} tone="peach" icon={<AlertIcon className="size-4" />} hint={t("dash.atRiskHint")} />
      </div>

      <div className="flex gap-2 text-sm">
        <Link href="?" className={cn("rounded-full px-4 py-2 font-semibold", filter !== "risk" ? "bg-ink text-page" : "bg-card text-muted ring-1 ring-line")}>{t("students.all")}</Link>
        <Link href="?filter=risk" className={cn("rounded-full px-4 py-2 font-semibold", filter === "risk" ? "bg-peach text-peach-ink" : "bg-card text-muted ring-1 ring-line")}>{t("dash.atRisk")} ({atRisk.length})</Link>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<UsersIcon />} title={filter === "risk" ? t("dash.noRisk") : t("students.none")} description={filter === "risk" ? undefined : t("students.noneHint")} />
      ) : (
        <Card className="overflow-hidden">
          <Table className="min-w-[820px]">
            <thead>
              <tr>
                <th>{t("role.STUDENT")}</th>
                <th>{t("common.progress")}</th>
                <th>{t("mock.attendance")}</th>
                <th>{t("dash.average")}</th>
                <th>{t("students.lastActive")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.student.id} className={r.atRisk && !r.completedAt ? "bg-peach-soft/40" : undefined}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.student.name} src={r.student.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold">{r.student.name}</div>
                        <div className="text-xs text-muted">{r.student.email}</div>
                      </div>
                      {r.completedAt ? <Badge tone="mint">{t("my.completed")}</Badge> : r.atRisk && <Badge tone="peach">{t("students.risk")}</Badge>}
                    </div>
                  </td>
                  <td className="w-40"><div className="flex items-center gap-2"><Progress value={r.lessonPct} /><span className="w-9 text-end text-xs">{r.lessonPct}%</span></div></td>
                  <td><Badge tone={r.attendance.pct !== null && r.attendance.pct < 75 ? "peach" : "mint"}>{r.attendance.pct === null ? "—" : `${r.attendance.pct}%`}</Badge></td>
                  <td className="font-bold">{r.average === null ? "—" : `${r.average}%`}</td>
                  <td className="text-muted">{r.student.lastSeenAt ? fmt.relative(r.student.lastSeenAt) : "—"}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <form action={nudgeStudent}>
                        <input type="hidden" name="courseId" value={course.id} />
                        <input type="hidden" name="userId" value={r.student.id} />
                        <Button variant="secondary" size="sm" title={t("students.nudgeHint")}>{t("students.nudge")}</Button>
                      </form>
                      <form action={removeStudent}>
                        <input type="hidden" name="courseId" value={course.id} />
                        <input type="hidden" name="userId" value={r.student.id} />
                        <ConfirmButton message={t("students.removeConfirm", { name: r.student.name })}>{t("students.remove")}</ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
