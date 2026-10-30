"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { type ActionResult, fail, guard, ok, optionalUrl, parseForm, requiredText } from "@/lib/action";
import { requireUser } from "@/lib/auth/user";
import { getCurriculum, notify, requireCourseMember } from "@/lib/courses";
import { percent } from "@/lib/utils";

export async function enroll(formData: FormData) {
  const user = await requireUser();
  const courseId = String(formData.get("courseId"));
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.status !== "PUBLISHED") return;
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId } },
    create: { userId: user.id, courseId },
    update: {},
  });
  await notify([course.instructorId], {
    title: "New enrollment",
    body: `${user.name} joined ${course.title}.`,
    href: `/teach/${course.id}/students`,
  });
  redirect(`/learn/${course.slug}`);
}

export async function unenroll(formData: FormData) {
  const user = await requireUser();
  const courseId = String(formData.get("courseId"));
  await prisma.enrollment.deleteMany({ where: { userId: user.id, courseId } });
  redirect("/dashboard");
}

/** Marks a lesson done, completes the course when every lesson is done, and moves to the next lesson. */
export async function completeLesson(formData: FormData) {
  const user = await requireUser();
  const lessonId = String(formData.get("lessonId"));
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: true } } } });
  if (!lesson) return;
  const course = lesson.module.course;
  await requireCourseMember(course.id, user);

  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    create: { userId: user.id, lessonId },
    update: {},
  });

  const curriculum = await getCurriculum(course.id, user.id);
  if (curriculum.done === curriculum.total) {
    const updated = await prisma.enrollment.updateMany({
      where: { userId: user.id, courseId: course.id, completedAt: null },
      data: { completedAt: new Date() },
    });
    if (updated.count > 0) {
      await notify([user.id], {
        title: "Course completed 🎓",
        body: `You finished ${course.title}. Your certificate is ready.`,
        href: "/certificates",
      });
    }
  }

  revalidatePath(`/learn/${course.slug}`, "layout");
  const next = curriculum.nextLesson;
  redirect(next ? `/learn/${course.slug}/lessons/${next.id}` : `/learn/${course.slug}?completed=1`);
}

const submissionSchema = z.object({
  assignmentId: z.string().min(1),
  content: requiredText(20_000, "Your answer"),
  linkUrl: optionalUrl,
});

export async function submitAssignment(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser();
    const { data, error } = parseForm(submissionSchema, formData);
    if (error) return error;
    const assignment = await prisma.assignment.findUnique({ where: { id: data.assignmentId }, include: { course: true } });
    if (!assignment) return fail("Assignment not found.");
    await requireCourseMember(assignment.courseId, user);

    const existing = await prisma.submission.findUnique({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId: user.id } },
    });
    if (existing?.gradedAt) return fail("This submission has already been graded and can no longer be changed.");

    await prisma.submission.upsert({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId: user.id } },
      create: { assignmentId: assignment.id, userId: user.id, content: data.content, linkUrl: data.linkUrl },
      update: { content: data.content, linkUrl: data.linkUrl, submittedAt: new Date() },
    });
    if (!existing) {
      await notify([assignment.course.instructorId], {
        title: "New submission",
        body: `${user.name} submitted “${assignment.title}”.`,
        href: `/teach/${assignment.courseId}/assignments/${assignment.id}`,
      });
    }
    revalidatePath(`/learn/${assignment.course.slug}`, "layout");
    return ok(existing ? "Submission updated." : "Submitted! Your instructor has been notified.");
  });
}

export async function submitQuiz(formData: FormData) {
  const user = await requireUser();
  const quizId = String(formData.get("quizId"));
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: { course: true, questions: { include: { options: true } } },
  });
  if (!quiz) return;
  await requireCourseMember(quiz.courseId, user);

  const used = await prisma.quizAttempt.count({ where: { quizId, userId: user.id } });
  if (used >= quiz.maxAttempts) redirect(`/learn/${quiz.course.slug}/quizzes/${quiz.id}`);

  const answers: Record<string, string> = {};
  let correct = 0;
  for (const q of quiz.questions) {
    const chosen = formData.get(`q_${q.id}`);
    if (typeof chosen !== "string") continue;
    answers[q.id] = chosen;
    if (q.options.some((o) => o.id === chosen && o.isCorrect)) correct++;
  }

  const attempt = await prisma.quizAttempt.create({
    data: {
      quizId,
      userId: user.id,
      correct,
      total: quiz.questions.length,
      percent: percent(correct, quiz.questions.length),
      answers: JSON.stringify(answers),
    },
  });
  revalidatePath(`/learn/${quiz.course.slug}`, "layout");
  redirect(`/learn/${quiz.course.slug}/quizzes/${quiz.id}?attempt=${attempt.id}`);
}

const threadSchema = z.object({
  courseId: z.string().min(1),
  title: requiredText(160, "Title"),
  body: requiredText(10_000, "Message"),
});

export async function createThread(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser();
    const { data, error } = parseForm(threadSchema, formData);
    if (error) return error;
    const { course } = await requireCourseMember(data.courseId, user);
    const thread = await prisma.thread.create({ data: { ...data, authorId: user.id } });
    if (course.instructorId !== user.id) {
      await notify([course.instructorId], {
        title: "New discussion question",
        body: `${user.name}: ${data.title}`,
        href: `/learn/${course.slug}/discussions/${thread.id}`,
      });
    }
    return ok(undefined, { redirectTo: `/learn/${course.slug}/discussions/${thread.id}` });
  });
}

const replySchema = z.object({ threadId: z.string().min(1), body: requiredText(10_000, "Reply") });

export async function replyToThread(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser();
    const { data, error } = parseForm(replySchema, formData);
    if (error) return error;
    const thread = await prisma.thread.findUnique({ where: { id: data.threadId }, include: { course: true, posts: true } });
    if (!thread) return fail("Discussion not found.");
    await requireCourseMember(thread.courseId, user);
    await prisma.post.create({ data: { threadId: thread.id, authorId: user.id, body: data.body } });

    // Everyone already in the conversation hears about the reply, except the person replying.
    const participants = new Set([thread.authorId, ...thread.posts.map((p) => p.authorId)]);
    participants.delete(user.id);
    await notify([...participants], {
      title: "New reply",
      body: `${user.name} replied to “${thread.title}”.`,
      href: `/learn/${thread.course.slug}/discussions/${thread.id}`,
    });
    revalidatePath(`/learn/${thread.course.slug}/discussions/${thread.id}`);
    return ok("Reply posted.");
  });
}

export async function markAllNotificationsRead() {
  const user = await requireUser();
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}

export async function openNotification(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id"));
  const n = await prisma.notification.findFirst({ where: { id, userId: user.id } });
  if (!n) return;
  if (!n.readAt) await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  redirect(n.href ?? "/notifications");
}
