import Link from "next/link";
import { notFound } from "next/navigation";
import { gradeSubmission } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/markdown";
import { ActionForm, SubmitButton } from "@/components/form";
import { Avatar, Badge, Card, Field, Input, Textarea } from "@/components/ui";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";

export default async function GradeAssignmentPage({ params, searchParams }: { params: Promise<{ courseId: string; id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { courseId, id } = await params;
  const { s } = await searchParams;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const assignment = await prisma.assignment.findFirst({
    where: { id, courseId: course.id },
    include: { submissions: { include: { user: { select: { name: true, email: true, avatarUrl: true } } }, orderBy: { submittedAt: "asc" } } },
  });
  if (!assignment) notFound();
  const enrolled = await prisma.enrollment.findMany({ where: { courseId: course.id }, include: { user: { select: { name: true, avatarUrl: true } } } });
  const missing = enrolled.filter((e) => !assignment.submissions.some((sub) => sub.userId === e.userId));
  // Ungraded first, so grading is a straight run through the queue.
  const sorted = [...assignment.submissions].sort((a, b) => Number(a.score !== null) - Number(b.score !== null));
  const current = sorted.find((x) => x.id === s) ?? sorted[0];
  const nextUp = current ? sorted[sorted.indexOf(current) + 1] : undefined;

  return (
    <div className="space-y-4">
      <Link href={`/teach/${course.id}/assignments`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeftIcon className="size-4" /> {t("learn.assignments")}</Link>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-extrabold">{assignment.title}</h2>
          <p className="text-sm text-muted">{t("asg.dueOn", { date: fmt.dateTime(assignment.dueAt) })} · {t("asg.points", { n: assignment.points })}</p>
        </div>
        <div className="flex gap-1.5">
          <Badge tone="mint">{t("asg.gradedN", { n: assignment.submissions.filter((x) => x.score !== null).length })}</Badge>
          <Badge tone="butter">{t("asg.toGrade", { n: assignment.submissions.filter((x) => x.score === null).length })}</Badge>
          <Badge tone="peach">{t("asg.missingN", { n: missing.length })}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="self-start overflow-hidden">
          <ul className="divide-y divide-line">
            {sorted.map((sub) => (
              <li key={sub.id}>
                <Link href={`?s=${sub.id}`} className={cn("flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-soft", sub.id === current?.id && "bg-mint-soft")}>
                  <Avatar name={sub.user.name} src={sub.user.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{sub.user.name}</span>
                  {sub.score === null ? <Badge tone="butter">{t("asg.new")}</Badge> : <Badge tone="mint">{sub.score}</Badge>}
                </Link>
              </li>
            ))}
            {missing.map((e) => (
              <li key={e.userId} className="flex items-center gap-2.5 px-4 py-3 text-sm text-faint">
                <Avatar name={e.user.name} src={e.user.avatarUrl} size="sm" className="opacity-60" />
                <span className="flex-1 truncate">{e.user.name}</span>
                <Badge tone="peach">{t("status.missing")}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        {current ? (
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Avatar name={current.user.name} src={current.user.avatarUrl} />
                  <div>
                    <div className="font-bold">{current.user.name}</div>
                    <div className="text-xs text-muted">{current.user.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  {fmt.dateTime(current.submittedAt)}
                  {current.submittedAt > assignment.dueAt && <Badge tone="butter">{t("status.late")}</Badge>}
                </div>
              </div>
              <div className="mt-5 rounded-2xl bg-soft p-5">
                <Markdown source={current.content} className="prose prose-sm max-w-none" />
                {current.linkUrl && <a href={current.linkUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold break-all text-mint-ink underline">{current.linkUrl}</a>}
              </div>
            </Card>
            <Card className="p-6">
              <ActionForm key={current.id} action={gradeSubmission} className="space-y-4">
                <input type="hidden" name="submissionId" value={current.id} />
                <Field label={t("asg.scoreOutOf", { n: assignment.points })}>
                  <Input name="score" type="number" min={0} max={assignment.points} defaultValue={current.score ?? ""} required className="max-w-40" />
                </Field>
                <Field label={t("asg.feedback")} hint={t("asg.feedbackHint")}>
                  <Textarea name="feedback" defaultValue={current.feedback ?? ""} rows={5} />
                </Field>
                <div className="flex flex-wrap items-center gap-3">
                  <SubmitButton>{current.gradedAt ? t("asg.updateGrade") : t("asg.saveGrade")}</SubmitButton>
                  {nextUp && <Link href={`?s=${nextUp.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-mint-ink">{t("asg.next")} <ArrowRightIcon className="size-4" /></Link>}
                </div>
              </ActionForm>
            </Card>
          </div>
        ) : (
          <Card className="p-10 text-center text-muted">{t("asg.noSubmissions")}</Card>
        )}
      </div>
    </div>
  );
}
