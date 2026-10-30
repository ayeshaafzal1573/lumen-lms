import { addScheduleSlot, deleteCourse, deleteScheduleSlot, setCourseStatus, updateCourse } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { CourseFields } from "@/components/course-form";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Button, Card, CardHeader, Field, Input, Select } from "@/components/ui";
import { MapPinIcon } from "@/components/icons";

export default async function CourseSettingsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const slots = await prisma.scheduleSlot.findMany({ where: { courseId: course.id }, orderBy: [{ day: "asc" }, { start: "asc" }] });
  const days = t("days.long").split(",");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader title={t("teach.details")} />
        <ActionForm action={updateCourse} className="p-5">
          <input type="hidden" name="courseId" value={course.id} />
          <CourseFields values={course} t={t} />
          <SubmitButton className="mt-6">{t("common.save")}</SubmitButton>
        </ActionForm>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader title={t("teach.classTimes")} subtitle={t("teach.classTimesHint")} />
          <ul className="divide-y divide-line">
            {slots.map((s) => (
              <li key={s.id} className="flex items-center gap-2 px-5 py-2.5 text-sm">
                <span className="w-20 font-semibold">{days[s.day]}</span>
                <span className="text-muted" dir="ltr">{s.start}–{s.end}</span>
                {s.room && <span className="flex items-center gap-0.5 text-xs text-muted"><MapPinIcon className="size-3" />{s.room}</span>}
                <form action={deleteScheduleSlot} className="ms-auto">
                  <input type="hidden" name="slotId" value={s.id} />
                  <button className="text-xs font-semibold text-faint hover:text-peach-ink">×</button>
                </form>
              </li>
            ))}
          </ul>
          <ActionForm action={addScheduleSlot} className="space-y-3 border-t border-line p-5" resetOnSuccess>
            <input type="hidden" name="courseId" value={course.id} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("teach.day")}>
                <Select name="day" defaultValue="0">{days.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select>
              </Field>
              <Field label={t("teach.room")}><Input name="room" maxLength={60} placeholder="Room 12" /></Field>
              <Field label={t("teach.start")}><Input name="start" type="time" defaultValue="09:00" required /></Field>
              <Field label={t("teach.end")}><Input name="end" type="time" defaultValue="10:30" required /></Field>
            </div>
            <SubmitButton size="sm" pending={t("common.adding")}>{t("teach.addSlot")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card>
          <CardHeader title={t("teach.visibility")} subtitle={t("teach.visibilityHint")} />
          <div className="grid grid-cols-3 gap-2 p-5">
            {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((s) => (
              <form key={s} action={setCourseStatus}>
                <input type="hidden" name="courseId" value={course.id} />
                <input type="hidden" name="status" value={s} />
                <Button variant={course.status === s ? "primary" : "secondary"} size="sm" className="w-full" disabled={course.status === s}>{t(`status.${s}` as MessageKey)}</Button>
              </form>
            ))}
          </div>
        </Card>
        <Card className="border-peach/60">
          <CardHeader title={t("teach.danger")} />
          <form action={deleteCourse} className="p-5">
            <input type="hidden" name="courseId" value={course.id} />
            <p className="mb-3 text-sm text-muted">{t("teach.deleteHint")}</p>
            <ConfirmButton message={t("teach.deleteConfirm")}>{t("teach.deleteCourse")}</ConfirmButton>
          </form>
        </Card>
      </div>
    </div>
  );
}
