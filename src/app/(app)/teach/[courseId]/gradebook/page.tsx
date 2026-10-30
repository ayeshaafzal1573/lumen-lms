import { requireUserPage } from "@/lib/auth/user";
import { getGradebook, requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn, letterGrade } from "@/lib/utils";
import { Card, EmptyState, LinkButton } from "@/components/ui";
import { ChartIcon, DownloadIcon } from "@/components/icons";

export default async function GradebookPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const { columns, rows } = await getGradebook(course.id);

  if (rows.length === 0) return <EmptyState icon={<ChartIcon />} title={t("gb.empty")} description={t("gb.emptyHint")} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t("gb.legend")} <span className="rounded-md bg-butter-soft px-1.5 font-semibold text-butter-ink">•</span> = {t("status.awaiting")}</p>
        <LinkButton href={`/teach/${course.id}/gradebook/export`} variant="secondary" size="sm" prefetch={false}><DownloadIcon className="size-4" /> {t("gb.export")}</LinkButton>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-soft text-muted">
            <tr>
              <th className="sticky start-0 bg-soft px-4 py-3 text-start font-semibold">{t("role.STUDENT")}</th>
              {columns.map((c) => (
                <th key={c.id} className="px-3 py-3 text-center font-semibold whitespace-nowrap">
                  <div className="max-w-32 truncate" title={c.title}>{c.title}</div>
                  <div className="text-[10px] font-normal text-faint">{c.kind === "quiz" ? `${t("cal.quiz")} %` : `/${c.max}`}</div>
                </th>
              ))}
              <th className="px-3 py-3 text-center font-semibold">{t("mock.attendance")}</th>
              <th className="px-3 py-3 text-center font-semibold">{t("grades.lessons")}</th>
              <th className="px-4 py-3 text-center font-semibold">{t("dash.average")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.student.id} className="border-t border-line">
                <td className="sticky start-0 bg-card px-4 py-2.5 font-semibold whitespace-nowrap">{r.student.name}</td>
                {r.cells.map((cell, i) => (
                  <td key={i} className="px-3 py-2.5 text-center">
                    <span className={cn("inline-block min-w-10 rounded-lg px-1.5 py-0.5", cell.pending ? "bg-butter-soft font-bold text-butter-ink" : cell.score === null ? "text-faint" : "")}>
                      {cell.pending ? "•" : cell.score === null ? "—" : cell.score}
                    </span>
                  </td>
                ))}
                <td className={cn("px-3 py-2.5 text-center", r.attendance.pct !== null && r.attendance.pct < 75 && "font-bold text-peach-ink")}>{r.attendance.pct === null ? "—" : `${r.attendance.pct}%`}</td>
                <td className="px-3 py-2.5 text-center text-muted">{r.lessonPct}%</td>
                <td className="px-4 py-2.5 text-center font-bold">
                  {r.average === null ? <span className="text-faint">—</span> : <span className={r.average < 60 ? "text-peach-ink" : ""}>{r.average}% <span className="text-xs font-normal text-faint">{letterGrade(r.average)}</span></span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
