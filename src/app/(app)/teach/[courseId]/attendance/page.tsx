import Link from "next/link";
import { deleteClassSession, saveAttendance } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { attendanceSummary, requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { cn, toDateTimeLocal } from "@/lib/utils";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Avatar, Badge, Card, CardHeader, EmptyState, Field, Input, LinkButton } from "@/components/ui";
import { ClipboardIcon, PlusIcon } from "@/components/icons";

const STATUSES = [
  { value: "PRESENT", short: "P", on: "peer-checked:bg-mint peer-checked:text-on-mint" },
  { value: "LATE", short: "L", on: "peer-checked:bg-butter peer-checked:text-butter-ink" },
  { value: "ABSENT", short: "A", on: "peer-checked:bg-peach peer-checked:text-peach-ink" },
  { value: "EXCUSED", short: "E", on: "peer-checked:bg-sky peer-checked:text-sky-ink" },
] as const;

/** Attendance register: a list of class sessions plus a one-screen roll call for a new or existing session. */
export default async function AttendanceRegisterPage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ session?: string }> }) {
  const { courseId } = await params;
  const { session: sessionId } = await searchParams;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const [sessions, students, summary] = await Promise.all([
    prisma.classSession.findMany({ where: { courseId: course.id }, include: { records: true }, orderBy: { date: "desc" } }),
    prisma.enrollment.findMany({ where: { courseId: course.id }, include: { user: { select: { id: true, name: true, avatarUrl: true } } }, orderBy: { user: { name: "asc" } } }),
    attendanceSummary({ courseIds: [course.id] }),
  ]);
  const editing = sessionId ? sessions.find((s) => s.id === sessionId) : undefined;
  const statusOf = (userId: string) => editing?.records.find((r) => r.userId === userId)?.status ?? "PRESENT";

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <Card className="overflow-hidden">
        <CardHeader
          title={editing ? t("att.editSession") : t("att.takeRoll")}
          subtitle={t("att.legend")}
          action={editing && <LinkButton href="?" variant="secondary" size="sm"><PlusIcon className="size-4" /> {t("att.new")}</LinkButton>}
        />
        {students.length === 0 ? (
          <div className="p-5"><EmptyState icon={<ClipboardIcon />} title={t("att.noStudents")} /></div>
        ) : (
          <ActionForm key={editing?.id ?? "new"} action={saveAttendance}>
            <input type="hidden" name="courseId" value={course.id} />
            {editing && <input type="hidden" name="sessionId" value={editing.id} />}
            <div className="grid gap-3 border-b border-line p-5 sm:grid-cols-[220px_1fr]">
              <Field label={t("att.date")}><Input name="date" type="datetime-local" defaultValue={toDateTimeLocal(editing?.date ?? new Date())} required /></Field>
              <Field label={t("att.topic")}><Input name="topic" defaultValue={editing?.topic ?? ""} maxLength={160} placeholder={t("att.topicPh")} /></Field>
            </div>
            <ul className="divide-y divide-line">
              {students.map((e) => {
                const s = summary.get(course.id, e.userId);
                return (
                  <li key={e.userId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <Avatar name={e.user.name} src={e.user.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{e.user.name}</div>
                      <div className={cn("text-xs", s.pct !== null && s.pct < 75 ? "text-peach-ink" : "text-muted")}>{s.pct === null ? "—" : t("att.overall", { n: s.pct })}</div>
                    </div>
                    <div className="flex gap-1" role="radiogroup" aria-label={e.user.name}>
                      {STATUSES.map((st) => (
                        <label key={st.value} className="cursor-pointer" title={t(`att.${st.value}` as MessageKey)}>
                          <input type="radio" name={`s_${e.userId}`} value={st.value} defaultChecked={statusOf(e.userId) === st.value} className="peer sr-only" />
                          <span className={cn("flex size-9 items-center justify-center rounded-xl bg-soft text-xs font-bold text-muted transition peer-focus-visible:ring-2 peer-focus-visible:ring-ring", st.on)}>{st.short}</span>
                        </label>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-line p-5">
              <SubmitButton pending={t("common.saving")}>{t("att.save")}</SubmitButton>
            </div>
          </ActionForm>
        )}
      </Card>

      <Card className="self-start">
        <CardHeader title={t("att.sessions")} subtitle={t("att.sessionsN", { n: sessions.length })} />
        {sessions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">{t("att.noSessions")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {sessions.map((s) => {
              const count = (st: string) => s.records.filter((r) => r.status === st).length;
              return (
                <li key={s.id} className={cn("px-5 py-3", s.id === editing?.id && "bg-mint-soft/50")}>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`?session=${s.id}`} className="min-w-0">
                      <div className="text-sm font-semibold hover:text-mint-ink">{fmt.weekday(s.date)}</div>
                      <div className="truncate text-xs text-muted">{s.topic || "—"}</div>
                    </Link>
                    <form action={deleteClassSession}>
                      <input type="hidden" name="sessionId" value={s.id} />
                      <ConfirmButton message={t("att.deleteConfirm")} className="text-xs text-faint hover:text-peach-ink">×</ConfirmButton>
                    </form>
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    <Badge tone="mint">P {count("PRESENT")}</Badge>
                    <Badge tone="butter">L {count("LATE")}</Badge>
                    <Badge tone="peach">A {count("ABSENT")}</Badge>
                    {count("EXCUSED") > 0 && <Badge tone="sky">E {count("EXCUSED")}</Badge>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
