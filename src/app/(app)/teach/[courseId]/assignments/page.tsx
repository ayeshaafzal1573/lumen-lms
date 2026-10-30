import Link from "next/link";
import { createAssignment, deleteAssignment } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { toDateTimeLocal } from "@/lib/utils";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Badge, Card, CardHeader, EmptyState, Field, IconTile, Input, Textarea } from "@/components/ui";
import { DocIcon } from "@/components/icons";

export default async function TeachAssignmentsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const [assignments, students] = await Promise.all([
    prisma.assignment.findMany({ where: { courseId: course.id }, orderBy: { dueAt: "asc" }, include: { submissions: { select: { score: true } } } }),
    prisma.enrollment.count({ where: { courseId: course.id } }),
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        {assignments.length === 0 ? (
          <EmptyState icon={<DocIcon />} title={t("asg.empty")} description={t("asg.emptyTeacher")} />
        ) : (
          assignments.map((a) => {
            const ungraded = a.submissions.filter((s) => s.score === null).length;
            return (
              <Card key={a.id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <IconTile tone="sky"><DocIcon /></IconTile>
                <Link href={`/teach/${course.id}/assignments/${a.id}`} className="min-w-0 flex-1">
                  <div className="truncate font-bold hover:text-mint-ink">{a.title}</div>
                  <div className="text-sm text-muted">{t("asg.dueOn", { date: fmt.dateTime(a.dueAt) })} · {t("asg.points", { n: a.points })}</div>
                </Link>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="sky">{a.submissions.length}/{students}</Badge>
                  {ungraded > 0 && <Badge tone="butter">{t("asg.toGrade", { n: ungraded })}</Badge>}
                </div>
                <form action={deleteAssignment}>
                  <input type="hidden" name="assignmentId" value={a.id} />
                  <ConfirmButton message={t("asg.deleteConfirm", { title: a.title })} className="text-xs font-semibold text-faint hover:text-peach-ink">{t("common.delete")}</ConfirmButton>
                </form>
              </Card>
            );
          })
        )}
      </div>
      <Card className="self-start">
        <CardHeader title={t("asg.new")} />
        <ActionForm action={createAssignment} className="space-y-3 p-5" resetOnSuccess>
          <input type="hidden" name="courseId" value={course.id} />
          <Field label={t("common.title")}><Input name="title" required maxLength={160} /></Field>
          <Field label={t("asg.instructions")} hint={t("common.markdown")}><Textarea name="instructions" required rows={6} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("asg.pointsLabel")}><Input name="points" type="number" min={1} max={1000} defaultValue={100} required /></Field>
            <Field label={t("grades.due")}><Input name="dueAt" type="datetime-local" defaultValue={toDateTimeLocal(new Date(Date.now() + 7 * 86_400_000))} required /></Field>
          </div>
          <SubmitButton className="w-full" pending={t("common.posting")}>{t("asg.publish")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
