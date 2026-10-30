import { notFound } from "next/navigation";
import { submitAssignment } from "@/actions/learn";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { percent } from "@/lib/utils";
import { Markdown } from "@/components/markdown";
import { ActionForm, SubmitButton } from "@/components/form";
import { Badge, Card, CardHeader, Field, Input, LinkButton, Ring, Textarea } from "@/components/ui";
import { ClockIcon } from "@/components/icons";

export default async function AssignmentPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage, enrollment } = await requireCourseView(slug, user);
  const assignment = await prisma.assignment.findFirst({ where: { id, courseId: course.id } });
  if (!assignment) notFound();
  const sub = await prisma.submission.findUnique({ where: { assignmentId_userId: { assignmentId: id, userId: user.id } } });
  const late = sub ? sub.submittedAt > assignment.dueAt : new Date() > assignment.dueAt;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-extrabold">{assignment.title}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={late && !sub ? "peach" : "butter"}><ClockIcon className="size-3" /> {fmt.dateTime(assignment.dueAt)} · {fmt.relative(assignment.dueAt)}</Badge>
          <Badge tone="lilac">{t("asg.points", { n: assignment.points })}</Badge>
        </div>
        <div className="mt-6"><Markdown source={assignment.instructions} /></div>
      </Card>

      <div className="space-y-4">
        {canManage && (
          <Card className="p-5">
            <p className="text-sm text-muted">{t("asg.teacherView")}</p>
            <LinkButton href={`/teach/${course.id}/assignments/${assignment.id}`} className="mt-3 w-full">{t("asg.grade")}</LinkButton>
          </Card>
        )}
        {sub?.gradedAt && (
          <Card className="overflow-hidden">
            <div className="flex items-center gap-4 bg-mint-soft p-5">
              <Ring value={percent(sub.score!, assignment.points)} size={72} />
              <div>
                <div className="text-sm font-semibold text-mint-ink">{t("asg.yourGrade")}</div>
                <div className="font-display text-3xl font-extrabold">{sub.score}<span className="text-lg text-muted">/{assignment.points}</span></div>
              </div>
            </div>
            {sub.feedback && (
              <div className="p-5">
                <div className="mb-1 text-xs font-bold tracking-wider text-faint uppercase">{t("asg.feedback")}</div>
                <Markdown source={sub.feedback} className="prose prose-sm max-w-none" />
              </div>
            )}
          </Card>
        )}
        {enrollment && (
          <Card>
            <CardHeader
              title={sub ? t("asg.yourSubmission") : t("asg.submitWork")}
              action={sub ? <Badge tone={late ? "butter" : "mint"}>{late ? t("status.late") : t("status.onTime")}</Badge> : late ? <Badge tone="peach">{t("status.pastDue")}</Badge> : null}
              subtitle={sub ? t("asg.lastSubmitted", { when: fmt.relative(sub.submittedAt) }) : undefined}
            />
            {sub?.gradedAt ? (
              <div className="space-y-2 p-5 text-sm">
                <p className="whitespace-pre-wrap">{sub.content}</p>
                {sub.linkUrl && <a href={sub.linkUrl} target="_blank" rel="noreferrer" className="font-semibold break-all text-mint-ink underline">{sub.linkUrl}</a>}
              </div>
            ) : (
              <ActionForm action={submitAssignment} className="space-y-4 p-5">
                <input type="hidden" name="assignmentId" value={assignment.id} />
                <Field label={t("asg.answer")} hint={t("common.markdown")}>
                  <Textarea name="content" defaultValue={sub?.content ?? ""} rows={8} required />
                </Field>
                <Field label={t("asg.link")} hint={t("asg.linkHint")}>
                  <Input name="linkUrl" type="url" defaultValue={sub?.linkUrl ?? ""} placeholder="https://" dir="ltr" />
                </Field>
                <SubmitButton className="w-full" pending={t("asg.submitting")}>{sub ? t("asg.update") : t("asg.submit")}</SubmitButton>
              </ActionForm>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
