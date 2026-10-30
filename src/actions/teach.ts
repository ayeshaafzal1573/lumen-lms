"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import {
  type ActionResult,
  dateField,
  fail,
  guard,
  intField,
  ok,
  optionalDate,
  optionalText,
  optionalUrl,
  parseForm,
  requiredText,
} from "@/lib/action";
import { requireUser } from "@/lib/auth/user";
import { enrolledUserIds, notify, requireCourseManager } from "@/lib/courses";
import { COVER_COLORS, slugify } from "@/lib/utils";

const STAFF = ["ADMIN", "INSTRUCTOR"] as const;

function refresh(courseId: string) {
  revalidatePath(`/teach/${courseId}`, "layout");
  revalidatePath("/learn", "layout");
  revalidatePath("/courses", "layout");
}

// ── Courses ─────────────────────────────────────────────────────────

const courseSchema = z.object({
  title: requiredText(120, "Title"),
  summary: requiredText(240, "Summary"),
  description: requiredText(10_000, "Description"),
  category: requiredText(60, "Category"),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  coverColor: z.enum(Object.keys(COVER_COLORS) as [string, ...string[]]),
  code: optionalText(20),
  term: optionalText(40),
  coverImage: optionalUrl,
});

async function uniqueSlug(title: string) {
  const base = slugify(title) || "course";
  let slug = base;
  for (let n = 2; await prisma.course.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
  return slug;
}

export async function createCourse(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const { data, error } = parseForm(courseSchema, formData);
    if (error) return error;
    const course = await prisma.course.create({
      data: {
        ...data,
        level: data.level,
        slug: await uniqueSlug(data.title),
        instructorId: user.id,
        modules: { create: { title: "Getting started", position: 0 } },
      },
    });
    return ok(undefined, { redirectTo: `/teach/${course.id}` });
  });
}

export async function updateCourse(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(courseSchema, formData);
    if (error) return error;
    await prisma.course.update({ where: { id: course.id }, data });
    refresh(course.id);
    return ok("Course details saved.");
  });
}

export async function setCourseStatus(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const course = await requireCourseManager(String(formData.get("courseId")), user);
  const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).parse(formData.get("status"));
  await prisma.course.update({ where: { id: course.id }, data: { status } });
  refresh(course.id);
}

export async function deleteCourse(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const course = await requireCourseManager(String(formData.get("courseId")), user);
  await prisma.course.delete({ where: { id: course.id } });
  revalidatePath("/", "layout");
  redirect("/teach");
}

// ── Curriculum ──────────────────────────────────────────────────────

export async function addModule(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(z.object({ title: requiredText(120, "Module title") }), formData);
    if (error) return error;
    const count = await prisma.module.count({ where: { courseId: course.id } });
    await prisma.module.create({ data: { courseId: course.id, title: data.title, position: count } });
    refresh(course.id);
    return ok("Module added.");
  });
}

async function moduleForManager(moduleId: string) {
  const user = await requireUser([...STAFF]);
  const mod = await prisma.module.findUniqueOrThrow({ where: { id: moduleId } });
  await requireCourseManager(mod.courseId, user);
  return mod;
}

export async function renameModule(formData: FormData) {
  const mod = await moduleForManager(String(formData.get("moduleId")));
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  if (title) await prisma.module.update({ where: { id: mod.id }, data: { title } });
  refresh(mod.courseId);
}

export async function deleteModule(formData: FormData) {
  const mod = await moduleForManager(String(formData.get("moduleId")));
  await prisma.module.delete({ where: { id: mod.id } });
  refresh(mod.courseId);
}

export async function moveModule(formData: FormData) {
  const mod = await moduleForManager(String(formData.get("moduleId")));
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const siblings = await prisma.module.findMany({ where: { courseId: mod.courseId }, orderBy: { position: "asc" } });
  const idx = siblings.findIndex((m) => m.id === mod.id);
  const swap = siblings[idx + dir];
  if (swap) {
    await prisma.$transaction([
      prisma.module.update({ where: { id: mod.id }, data: { position: swap.position } }),
      prisma.module.update({ where: { id: swap.id }, data: { position: mod.position } }),
    ]);
  }
  refresh(mod.courseId);
}

const lessonSchema = z.object({
  title: requiredText(160, "Lesson title"),
  type: z.enum(["TEXT", "VIDEO"]),
  content: z.string().max(50_000).default(""),
  videoUrl: optionalUrl,
  durationMin: intField(1, 600),
});

export async function addLesson(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const mod = await moduleForManager(String(formData.get("moduleId")));
    const { data, error } = parseForm(lessonSchema, formData);
    if (error) return error;
    const count = await prisma.lesson.count({ where: { moduleId: mod.id } });
    await prisma.lesson.create({ data: { ...data, moduleId: mod.id, position: count } });
    refresh(mod.courseId);
    return ok("Lesson added.");
  });
}

export async function updateLesson(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const lesson = await prisma.lesson.findUnique({ where: { id: String(formData.get("lessonId")) }, include: { module: true } });
    if (!lesson) return fail("Lesson not found.");
    await requireCourseManager(lesson.module.courseId, user);
    const { data, error } = parseForm(lessonSchema, formData);
    if (error) return error;
    await prisma.lesson.update({ where: { id: lesson.id }, data });
    refresh(lesson.module.courseId);
    return ok("Lesson saved.", { redirectTo: `/teach/${lesson.module.courseId}` });
  });
}

export async function deleteLesson(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const lesson = await prisma.lesson.findUniqueOrThrow({ where: { id: String(formData.get("lessonId")) }, include: { module: true } });
  await requireCourseManager(lesson.module.courseId, user);
  await prisma.lesson.delete({ where: { id: lesson.id } });
  refresh(lesson.module.courseId);
}

// ── Assignments ─────────────────────────────────────────────────────

const assignmentSchema = z.object({
  title: requiredText(160, "Title"),
  instructions: requiredText(20_000, "Instructions"),
  points: intField(1, 1000),
  dueAt: dateField,
});

export async function createAssignment(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(assignmentSchema, formData);
    if (error) return error;
    const assignment = await prisma.assignment.create({ data: { ...data, courseId: course.id } });
    await notify(await enrolledUserIds(course.id), {
      title: "New assignment",
      body: `${assignment.title} was posted in ${course.title}.`,
      href: `/learn/${course.slug}/assignments/${assignment.id}`,
    });
    refresh(course.id);
    return ok("Assignment published.", { redirectTo: `/teach/${course.id}/assignments` });
  });
}

export async function deleteAssignment(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const a = await prisma.assignment.findUniqueOrThrow({ where: { id: String(formData.get("assignmentId")) } });
  await requireCourseManager(a.courseId, user);
  await prisma.assignment.delete({ where: { id: a.id } });
  refresh(a.courseId);
}

const gradeSchema = z.object({
  submissionId: z.string().min(1),
  score: intField(0, 1000),
  feedback: optionalText(5000),
});

export async function gradeSubmission(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const { data, error } = parseForm(gradeSchema, formData);
    if (error) return error;
    const sub = await prisma.submission.findUnique({
      where: { id: data.submissionId },
      include: { assignment: { include: { course: true } } },
    });
    if (!sub) return fail("Submission not found.");
    await requireCourseManager(sub.assignment.courseId, user);
    if (data.score > sub.assignment.points) return fail(`Score cannot exceed ${sub.assignment.points} points.`);
    await prisma.submission.update({
      where: { id: sub.id },
      data: { score: data.score, feedback: data.feedback, gradedAt: new Date() },
    });
    await notify([sub.userId], {
      title: "Assignment graded",
      body: `“${sub.assignment.title}”: ${data.score}/${sub.assignment.points}.`,
      href: `/learn/${sub.assignment.course.slug}/assignments/${sub.assignmentId}`,
    });
    refresh(sub.assignment.courseId);
    return ok("Grade saved and student notified.");
  });
}

// ── Quizzes ─────────────────────────────────────────────────────────

const questionsSchema = z
  .array(
    z.object({
      prompt: z.string().trim().min(1, "Every question needs a prompt").max(1000),
      explain: z.string().trim().max(1000).optional(),
      options: z.array(z.string().trim().min(1, "Options cannot be empty").max(300)).min(2, "Each question needs 2+ options").max(6),
      correct: z.number().int().min(0),
    }),
  )
  .min(1, "Add at least one question");

const quizSchema = z.object({
  title: requiredText(160, "Title"),
  description: z.string().max(2000).default(""),
  maxAttempts: intField(1, 20),
  passPercent: intField(0, 100),
  dueAt: optionalDate,
  questions: z.string().transform((s, ctx) => {
    try {
      return JSON.parse(s) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid question data" });
      return z.NEVER;
    }
  }),
});

export async function createQuiz(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(quizSchema, formData);
    if (error) return error;
    const parsed = questionsSchema.safeParse(data.questions);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your questions.");
    for (const q of parsed.data) if (q.correct >= q.options.length) return fail("Mark a correct answer for every question.");

    const quiz = await prisma.quiz.create({
      data: {
        courseId: course.id,
        title: data.title,
        description: data.description,
        maxAttempts: data.maxAttempts,
        passPercent: data.passPercent,
        dueAt: data.dueAt,
        questions: {
          create: parsed.data.map((q, qi) => ({
            prompt: q.prompt,
            explain: q.explain || null,
            position: qi,
            options: { create: q.options.map((text, oi) => ({ text, position: oi, isCorrect: oi === q.correct })) },
          })),
        },
      },
    });
    await notify(await enrolledUserIds(course.id), {
      title: "New quiz",
      body: `${quiz.title} is open in ${course.title}.`,
      href: `/learn/${course.slug}/quizzes/${quiz.id}`,
    });
    refresh(course.id);
    return ok("Quiz published.", { redirectTo: `/teach/${course.id}/quizzes` });
  });
}

export async function deleteQuiz(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const quiz = await prisma.quiz.findUniqueOrThrow({ where: { id: String(formData.get("quizId")) } });
  await requireCourseManager(quiz.courseId, user);
  await prisma.quiz.delete({ where: { id: quiz.id } });
  refresh(quiz.courseId);
}

// ── Communication ───────────────────────────────────────────────────

const announcementSchema = z.object({ title: requiredText(160, "Title"), body: requiredText(10_000, "Message") });

export async function postAnnouncement(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(announcementSchema, formData);
    if (error) return error;
    await prisma.announcement.create({ data: { ...data, courseId: course.id, authorId: user.id } });
    await notify(await enrolledUserIds(course.id), {
      title: `📣 ${course.title}`,
      body: data.title,
      href: `/learn/${course.slug}/announcements`,
    });
    revalidatePath(`/learn/${course.slug}`, "layout");
    return ok("Announcement sent to all enrolled students.");
  });
}

export async function moderateThread(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const thread = await prisma.thread.findUniqueOrThrow({ where: { id: String(formData.get("threadId")) }, include: { course: true } });
  await requireCourseManager(thread.courseId, user);
  const op = formData.get("op");
  if (op === "pin") await prisma.thread.update({ where: { id: thread.id }, data: { pinned: !thread.pinned } });
  if (op === "resolve") await prisma.thread.update({ where: { id: thread.id }, data: { resolved: !thread.resolved } });
  if (op === "delete") {
    await prisma.thread.delete({ where: { id: thread.id } });
    redirect(`/learn/${thread.course.slug}/discussions`);
  }
  revalidatePath(`/learn/${thread.course.slug}/discussions`, "layout");
}

export async function removeStudent(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const course = await requireCourseManager(String(formData.get("courseId")), user);
  await prisma.enrollment.deleteMany({ where: { courseId: course.id, userId: String(formData.get("userId")) } });
  refresh(course.id);
}

export async function nudgeStudent(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const course = await requireCourseManager(String(formData.get("courseId")), user);
  await notify([String(formData.get("userId"))], {
    title: `A note from ${user.name}`,
    body: `Checking in on your progress in ${course.title} — reach out on the discussion board if you're stuck!`,
    href: `/learn/${course.slug}`,
  });
  refresh(course.id);
}

// ── Timetable ───────────────────────────────────────────────────────

const slotSchema = z.object({
  day: intField(0, 6),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Pick a start time"),
  end: z.string().regex(/^\d{2}:\d{2}$/, "Pick an end time"),
  room: z.string().trim().max(60).default(""),
});

export async function addScheduleSlot(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(slotSchema, formData);
    if (error) return error;
    if (data.end <= data.start) return fail("The class must end after it starts.");
    await prisma.scheduleSlot.create({ data: { ...data, courseId: course.id } });
    refresh(course.id);
    revalidatePath("/timetable");
    return ok("Added to the timetable.");
  });
}

export async function deleteScheduleSlot(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const slot = await prisma.scheduleSlot.findUniqueOrThrow({ where: { id: String(formData.get("slotId")) } });
  await requireCourseManager(slot.courseId, user);
  await prisma.scheduleSlot.delete({ where: { id: slot.id } });
  refresh(slot.courseId);
  revalidatePath("/timetable");
}

// ── Attendance ──────────────────────────────────────────────────────

const STATUSES = ["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const;

/** Creates (or updates) a class session and records every student's attendance in one go. */
export async function saveAttendance(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser([...STAFF]);
    const course = await requireCourseManager(String(formData.get("courseId")), user);
    const { data, error } = parseForm(z.object({ date: dateField, topic: z.string().trim().max(160).default("") }), formData);
    if (error) return error;

    const sessionId = String(formData.get("sessionId") ?? "");
    const session = sessionId
      ? await prisma.classSession.update({ where: { id: sessionId, courseId: course.id }, data: { date: data.date, topic: data.topic } })
      : await prisma.classSession.create({ data: { courseId: course.id, date: data.date, topic: data.topic } });

    const students = await enrolledUserIds(course.id);
    const absent: string[] = [];
    await prisma.$transaction(
      students.map((userId) => {
        const raw = formData.get(`s_${userId}`);
        const status = STATUSES.includes(raw as (typeof STATUSES)[number]) ? (raw as (typeof STATUSES)[number]) : "PRESENT";
        if (status === "ABSENT") absent.push(userId);
        return prisma.attendance.upsert({
          where: { sessionId_userId: { sessionId: session.id, userId } },
          create: { sessionId: session.id, userId, status },
          update: { status },
        });
      }),
    );

    // Absences reach the student and, for schools, their parents/guardians too.
    if (!sessionId && absent.length) {
      const guardians = await prisma.parentLink.findMany({ where: { studentId: { in: absent } }, include: { student: { select: { name: true } } } });
      await notify(absent, { title: "Marked absent", body: `You were marked absent in ${course.title}.`, href: `/learn/${course.slug}/attendance` });
      for (const g of guardians) {
        await notify([g.parentId], { title: "Absence notice", body: `${g.student.name} was absent from ${course.title}.`, href: `/children/${g.studentId}` });
      }
    }
    refresh(course.id);
    return ok("Attendance saved.", { redirectTo: `/teach/${course.id}/attendance` });
  });
}

export async function deleteClassSession(formData: FormData) {
  const user = await requireUser([...STAFF]);
  const session = await prisma.classSession.findUniqueOrThrow({ where: { id: String(formData.get("sessionId")) } });
  await requireCourseManager(session.courseId, user);
  await prisma.classSession.delete({ where: { id: session.id } });
  refresh(session.courseId);
}
