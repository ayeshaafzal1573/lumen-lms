import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AuthError, type CurrentUser } from "@/lib/auth/user";
import { percent } from "@/lib/utils";

/** Loads a course by slug together with what the current user may do in it. */
export const getCourseAccess = cache(async (slug: string, user: CurrentUser) => {
  const course = await prisma.course.findUnique({
    where: { slug },
    include: { instructor: { select: { id: true, name: true, bio: true, avatarUrl: true } } },
  });
  if (!course) return null;
  const canManage = user.role === "ADMIN" || course.instructorId === user.id;
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
  });
  return { course, canManage, enrollment, canView: canManage || !!enrollment };
});

/** For course pages: 404 for unknown courses, redirect to the catalog page when not enrolled. */
export async function requireCourseView(slug: string, user: CurrentUser) {
  const access = await getCourseAccess(slug, user);
  if (!access) notFound();
  if (!access.canView) redirect(`/courses/${slug}`);
  return access;
}

/** For server actions on a course the user must teach (or administer). */
export async function requireCourseManager(courseId: string, user: CurrentUser) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new AuthError("Course not found.");
  if (user.role !== "ADMIN" && course.instructorId !== user.id) throw new AuthError("Only the course instructor can do that.");
  return course;
}

/** For server actions that need the user to be a member (student or staff) of a course. */
export async function requireCourseMember(courseId: string, user: CurrentUser) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new AuthError("Course not found.");
  if (user.role === "ADMIN" || course.instructorId === user.id) return { course, canManage: true };
  const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } });
  if (!enrollment) throw new AuthError("Enroll in this course first.");
  return { course, canManage: false };
}

/** For teaching-studio pages: the course must exist and be managed by the user. */
export const requireManagedCoursePage = cache(async (courseId: string, user: CurrentUser) => {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) notFound();
  if (user.role !== "ADMIN" && course.instructorId !== user.id) redirect("/teach");
  return course;
});

/** Ordered curriculum with the user's completion flags (cached per request: layout + page share it). */
export const getCurriculum = cache(async (courseId: string, userId: string) => {
  const modules = await prisma.module.findMany({
    where: { courseId },
    orderBy: { position: "asc" },
    include: {
      lessons: {
        orderBy: { position: "asc" },
        include: { progress: { where: { userId }, select: { id: true } } },
      },
    },
  });
  const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title, done: l.progress.length > 0 })));
  const done = lessons.filter((l) => l.done).length;
  const nextLesson = lessons.find((l) => !l.done) ?? null;
  return {
    modules: modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, done: l.progress.length > 0 })) })),
    lessons,
    done,
    total: lessons.length,
    pct: percent(done, lessons.length),
    nextLesson,
  };
});

/** Lesson-completion percentage per course for one user (two queries regardless of course count). */
export async function progressByCourse(userId: string, courseIds: string[]) {
  const map = new Map<string, { done: number; total: number; pct: number }>();
  if (courseIds.length === 0) return map;
  const [totals, done] = await Promise.all([
    prisma.lesson.findMany({ where: { module: { courseId: { in: courseIds } } }, select: { module: { select: { courseId: true } } } }),
    prisma.lessonProgress.findMany({
      where: { userId, lesson: { module: { courseId: { in: courseIds } } } },
      select: { lesson: { select: { module: { select: { courseId: true } } } } },
    }),
  ]);
  for (const id of courseIds) map.set(id, { done: 0, total: 0, pct: 0 });
  for (const l of totals) map.get(l.module.courseId)!.total++;
  for (const p of done) map.get(p.lesson.module.courseId)!.done++;
  for (const v of map.values()) v.pct = percent(v.done, v.total);
  return map;
}

// ── Attendance ──────────────────────────────────────────────────────

export type AttendanceSummary = { present: number; late: number; absent: number; excused: number; counted: number; pct: number | null };

const emptyAttendance = (): AttendanceSummary => ({ present: 0, late: 0, absent: 0, excused: 0, counted: 0, pct: null });

/** Attendance per (course, student). Late counts as attended; excused sessions are left out of the rate. */
export async function attendanceSummary(where: { userIds?: string[]; courseIds?: string[] }) {
  const records = await prisma.attendance.findMany({
    where: {
      ...(where.userIds ? { userId: { in: where.userIds } } : {}),
      ...(where.courseIds ? { session: { courseId: { in: where.courseIds } } } : {}),
    },
    select: { userId: true, status: true, session: { select: { courseId: true } } },
  });
  const map = new Map<string, AttendanceSummary>();
  for (const r of records) {
    const key = `${r.session.courseId}:${r.userId}`;
    const s = map.get(key) ?? emptyAttendance();
    if (r.status === "PRESENT") s.present++;
    else if (r.status === "LATE") s.late++;
    else if (r.status === "ABSENT") s.absent++;
    else s.excused++;
    map.set(key, s);
  }
  for (const s of map.values()) {
    s.counted = s.present + s.late + s.absent;
    s.pct = s.counted ? percent(s.present + s.late, s.counted) : null;
  }
  return {
    get: (courseId: string, userId: string) => map.get(`${courseId}:${userId}`) ?? emptyAttendance(),
    /** Combined across all of a user's courses. */
    forUser(userId: string) {
      const total = emptyAttendance();
      for (const [k, s] of map) {
        if (!k.endsWith(`:${userId}`)) continue;
        total.present += s.present;
        total.late += s.late;
        total.absent += s.absent;
        total.excused += s.excused;
      }
      total.counted = total.present + total.late + total.absent;
      total.pct = total.counted ? percent(total.present + total.late, total.counted) : null;
      return total;
    },
  };
}

// ── Deadlines, timetable, family ────────────────────────────────────

export type Deadline = {
  id: string;
  kind: "assignment" | "quiz";
  title: string;
  dueAt: Date;
  courseTitle: string;
  courseSlug: string;
  href: string;
  done: boolean;
};

/** Course filter for "the courses this user is involved in". Parents see their children's courses. */
export async function myCourseFilter(user: CurrentUser) {
  if (user.role === "ADMIN") return {};
  if (user.role === "INSTRUCTOR") return { instructorId: user.id };
  if (user.role === "PARENT") {
    const kids = await prisma.parentLink.findMany({ where: { parentId: user.id }, select: { studentId: true } });
    return { enrollments: { some: { userId: { in: kids.map((k) => k.studentId) } } } };
  }
  return { enrollments: { some: { userId: user.id } } };
}

/** Assignment and quiz deadlines across the user's courses; `subjectId` decides whose work counts as done. */
export async function getDeadlines(user: CurrentUser, opts: { from?: Date; to?: Date; subjectId?: string } = {}) {
  const courseFilter = await myCourseFilter(user);
  const subject = opts.subjectId ?? user.id;
  const dueAt = { ...(opts.from ? { gte: opts.from } : {}), ...(opts.to ? { lte: opts.to } : {}) };

  const [assignments, quizzes] = await Promise.all([
    prisma.assignment.findMany({
      where: { course: courseFilter, dueAt },
      include: { course: { select: { title: true, slug: true } }, submissions: { where: { userId: subject }, select: { id: true } } },
      orderBy: { dueAt: "asc" },
    }),
    prisma.quiz.findMany({
      where: { course: courseFilter, dueAt: { not: null, ...dueAt } },
      include: { course: { select: { title: true, slug: true } }, attempts: { where: { userId: subject }, select: { id: true } } },
      orderBy: { dueAt: "asc" },
    }),
  ]);

  const items: Deadline[] = [
    ...assignments.map((a) => ({
      id: a.id,
      kind: "assignment" as const,
      title: a.title,
      dueAt: a.dueAt,
      courseTitle: a.course.title,
      courseSlug: a.course.slug,
      href: `/learn/${a.course.slug}/assignments/${a.id}`,
      done: a.submissions.length > 0,
    })),
    ...quizzes.map((q) => ({
      id: q.id,
      kind: "quiz" as const,
      title: q.title,
      dueAt: q.dueAt!,
      courseTitle: q.course.title,
      courseSlug: q.course.slug,
      href: `/learn/${q.course.slug}/quizzes/${q.id}`,
      done: q.attempts.length > 0,
    })),
  ];
  return items.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}

export async function getTimetable(user: CurrentUser) {
  const courseFilter = await myCourseFilter(user);
  return prisma.scheduleSlot.findMany({
    where: { course: { ...courseFilter, status: { not: "ARCHIVED" } } },
    include: { course: { select: { id: true, slug: true, title: true, code: true, coverColor: true, instructor: { select: { name: true } } } } },
    orderBy: [{ day: "asc" }, { start: "asc" }],
  });
}

export async function getChildren(parentId: string) {
  const links = await prisma.parentLink.findMany({
    where: { parentId },
    include: { student: { select: { id: true, name: true, email: true, avatarUrl: true, lastSeenAt: true } } },
  });
  return links.map((l) => ({ ...l.student, relation: l.relation }));
}

/** Everything a guardian needs about one learner: courses, progress, grades and attendance. */
export async function getStudentReport(studentId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: studentId },
    include: { course: { include: { instructor: { select: { name: true } } } } },
    orderBy: { enrolledAt: "asc" },
  });
  const courseIds = enrollments.map((e) => e.courseId);
  const [progress, attendance, submissions, attempts] = await Promise.all([
    progressByCourse(studentId, courseIds),
    attendanceSummary({ userIds: [studentId], courseIds }),
    prisma.submission.findMany({ where: { userId: studentId, assignment: { courseId: { in: courseIds } } }, include: { assignment: true }, orderBy: { submittedAt: "desc" } }),
    prisma.quizAttempt.findMany({ where: { userId: studentId, quiz: { courseId: { in: courseIds } } }, include: { quiz: true } }),
  ]);
  const courses = enrollments.map((e) => {
    const subs = submissions.filter((s) => s.assignment.courseId === e.courseId && s.score !== null);
    const bestByQuiz = new Map<string, number>();
    for (const a of attempts.filter((x) => x.quiz.courseId === e.courseId)) bestByQuiz.set(a.quizId, Math.max(bestByQuiz.get(a.quizId) ?? 0, a.percent));
    const earned = subs.reduce((s, x) => s + x.score!, 0) + [...bestByQuiz.values()].reduce((s, x) => s + x, 0);
    const possible = subs.reduce((s, x) => s + x.assignment.points, 0) + bestByQuiz.size * 100;
    return {
      enrollment: e,
      course: e.course,
      lessonPct: progress.get(e.courseId)?.pct ?? 0,
      average: possible ? percent(earned, possible) : null,
      attendance: attendance.get(e.courseId, studentId),
    };
  });
  return { courses, recent: submissions.slice(0, 6), attendance: attendance.forUser(studentId) };
}

// ── Gradebook ───────────────────────────────────────────────────────

/** Per-student grade summary for a course in a fixed number of queries (no per-student round trips). */
export async function getGradebook(courseId: string) {
  const [enrollments, assignments, quizzes, lessonCount, progressRows, attendance] = await Promise.all([
    prisma.enrollment.findMany({
      where: { courseId },
      include: { user: { select: { id: true, name: true, email: true, lastSeenAt: true, avatarUrl: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.assignment.findMany({ where: { courseId }, orderBy: { dueAt: "asc" }, include: { submissions: true } }),
    prisma.quiz.findMany({ where: { courseId }, orderBy: { createdAt: "asc" }, include: { attempts: true } }),
    prisma.lesson.count({ where: { module: { courseId } } }),
    prisma.lessonProgress.groupBy({ by: ["userId"], where: { lesson: { module: { courseId } } }, _count: true }),
    attendanceSummary({ courseIds: [courseId] }),
  ]);
  const doneByUser = new Map(progressRows.map((r) => [r.userId, r._count]));

  const columns = [
    ...assignments.map((a) => ({ id: a.id, kind: "assignment" as const, title: a.title, max: a.points })),
    ...quizzes.map((q) => ({ id: q.id, kind: "quiz" as const, title: q.title, max: 100 })),
  ];

  const rows = enrollments.map((e) => {
    const cells = [
      ...assignments.map((a) => {
        const sub = a.submissions.find((s) => s.userId === e.userId);
        return { submitted: !!sub, score: sub?.score ?? null, pending: !!sub && sub.score === null };
      }),
      ...quizzes.map((q) => {
        const mine = q.attempts.filter((a) => a.userId === e.userId);
        return { submitted: mine.length > 0, score: mine.length ? Math.max(...mine.map((a) => a.percent)) : null, pending: false };
      }),
    ];
    let earned = 0;
    let possible = 0;
    cells.forEach((c, i) => {
      if (c.score !== null) {
        earned += c.score;
        possible += columns[i]!.max;
      }
    });
    const lessonPct = percent(doneByUser.get(e.userId) ?? 0, lessonCount);
    const average = possible ? percent(earned, possible) : null;
    const att = attendance.get(courseId, e.userId);
    // A learner is "at risk" when they are falling behind on content, scoring poorly or missing class.
    const atRisk = lessonPct < 30 || (average !== null && average < 60) || (att.pct !== null && att.pct < 75);
    return { student: e.user, enrolledAt: e.enrolledAt, completedAt: e.completedAt, cells, average, lessonPct, attendance: att, atRisk };
  });

  return { columns, rows };
}

export async function notify(userIds: string[], data: { title: string; body: string; href?: string }) {
  if (userIds.length === 0) return;
  await prisma.notification.createMany({ data: userIds.map((userId) => ({ userId, ...data })) });
}

export async function enrolledUserIds(courseId: string) {
  const rows = await prisma.enrollment.findMany({ where: { courseId }, select: { userId: true } });
  return rows.map((r) => r.userId);
}
