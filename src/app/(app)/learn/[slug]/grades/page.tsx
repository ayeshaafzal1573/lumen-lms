import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getCurriculum, requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { letterGrade, percent } from "@/lib/utils";
import { Badge, Card, Ring, StatCard, Table, type Tone } from "@/components/ui";

export default async function GradesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course } = await requireCourseView(slug, user);
  const [assignments, quizzes, curriculum] = await Promise.all([
    prisma.assignment.findMany({ where: { courseId: course.id }, orderBy: { dueAt: "asc" }, include: { submissions: { where: { userId: user.id } } } }),
    prisma.quiz.findMany({ where: { courseId: course.id }, orderBy: { createdAt: "asc" }, include: { attempts: { where: { userId: user.id } } } }),
    getCurriculum(course.id, user.id),
  ]);

  type Status = "graded" | "awaiting" | "missing" | "notSubmitted" | "notAttempted";
  const rows: { id: string; kind: string; title: string; date: Date; score: number | null; max: number; status: Status }[] = [
    ...assignments.map((a) => {
      const s = a.submissions[0];
      const status: Status = s ? (s.score === null ? "awaiting" : "graded") : a.dueAt < new Date() ? "missing" : "notSubmitted";
      return { id: a.id, kind: t("cal.assignment"), title: a.title, date: a.dueAt, score: s?.score ?? null, max: a.points, status };
    }),
    ...quizzes.map((q) => {
      const best = q.attempts.length ? Math.max(...q.attempts.map((a) => a.percent)) : null;
      return { id: q.id, kind: t("cal.quiz"), title: q.title, date: q.dueAt ?? q.createdAt, score: best, max: 100, status: (best === null ? "notAttempted" : "graded") as Status };
    }),
  ];
  const graded = rows.filter((r) => r.score !== null);
  const overall = graded.length ? percent(graded.reduce((s, r) => s + r.score!, 0), graded.reduce((s, r) => s + r.max, 0)) : null;
  const tone: Record<Status, Tone> = { graded: "mint", missing: "peach", awaiting: "sky", notSubmitted: "neutral", notAttempted: "neutral" };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-5 p-5">
          <Ring value={overall ?? 0} size={92} label={overall === null ? "—" : <span className="text-xl">{letterGrade(overall)}</span>} />
          <div>
            <div className="text-sm text-muted">{t("grades.current")}</div>
            <div className="font-display text-3xl font-extrabold">{overall === null ? "—" : `${overall}%`}</div>
          </div>
        </Card>
        <div className="grid grid-cols-3 gap-4">
          <StatCard label={t("grades.graded")} value={`${graded.length}/${rows.length}`} tone="sky" />
          <StatCard label={t("grades.lessons")} value={`${curriculum.pct}%`} tone="mint" />
          <StatCard label={t("grades.missing")} value={rows.filter((r) => r.status === "missing").length} tone="peach" />
        </div>
      </div>
      <Card className="overflow-hidden">
        <Table>
          <thead>
            <tr>
              <th>{t("grades.item")}</th>
              <th>{t("grades.due")}</th>
              <th>{t("grades.status")}</th>
              <th className="!text-end">{t("grades.score")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><div className="font-semibold">{r.title}</div><div className="text-xs text-muted">{r.kind}</div></td>
                <td className="text-muted">{fmt.date(r.date)}</td>
                <td><Badge tone={tone[r.status]}>{t(`grades.s.${r.status}` as MessageKey)}</Badge></td>
                <td className="text-end font-bold">{r.score === null ? "—" : `${r.score}/${r.max}`}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
