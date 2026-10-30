import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { attendanceSummary, requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { Badge, Card, CardHeader, EmptyState, Ring, StatCard, type Tone } from "@/components/ui";
import { ClipboardIcon } from "@/components/icons";

const STATUS_TONE: Record<string, Tone> = { PRESENT: "mint", LATE: "butter", ABSENT: "peach", EXCUSED: "sky" };

export default async function MyAttendancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course } = await requireCourseView(slug, user);
  const [records, summary] = await Promise.all([
    prisma.attendance.findMany({ where: { userId: user.id, session: { courseId: course.id } }, include: { session: true }, orderBy: { session: { date: "desc" } } }),
    attendanceSummary({ userIds: [user.id], courseIds: [course.id] }),
  ]);
  const s = summary.get(course.id, user.id);
  if (records.length === 0) return <EmptyState icon={<ClipboardIcon />} title={t("att.none")} description={t("att.noneHint")} />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-5 p-5">
          <Ring value={s.pct ?? 0} size={92} tone={s.pct !== null && s.pct < 75 ? "peach" : "mint"} />
          <div>
            <div className="text-sm text-muted">{t("att.rate")}</div>
            <div className="font-display text-xl font-extrabold">{s.pct !== null && s.pct < 75 ? t("att.low") : t("att.good")}</div>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label={t("att.PRESENT")} value={s.present} tone="mint" />
          <StatCard label={t("att.LATE")} value={s.late} tone="butter" />
          <StatCard label={t("att.ABSENT")} value={s.absent} tone="peach" />
          <StatCard label={t("att.EXCUSED")} value={s.excused} tone="sky" />
        </div>
      </div>
      <Card>
        <CardHeader title={t("att.history")} />
        <ul className="divide-y divide-line">
          {records.map((r) => (
            <li key={r.id} className="flex items-center gap-4 px-5 py-3">
              <span className="w-28 shrink-0 text-sm font-semibold">{fmt.weekday(r.session.date)}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{r.session.topic}</span>
              <Badge tone={STATUS_TONE[r.status]}>{t(`att.${r.status}` as MessageKey)}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
