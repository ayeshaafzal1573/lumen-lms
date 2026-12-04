/*
 * Prisma implementation of the mentor's data surface.
 *
 * Every query filters by the student id passed in (which comes from the session, never from
 * the model) and by enrollment, so a course the student is not in simply has no rows to return.
 */
import { prisma } from "@/lib/db";
import { percent } from "@/lib/utils";
import type { CourseExcerpt, GradeRow, PendingWorkRow, ProgressRow, StudentData } from "./tools";

function clampText(value: string, max = 260) {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function excerptAround(text: string, terms: string[]) {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return "";
  const lower = flat.toLowerCase();
  let index = -1;
  for (const term of terms) {
    const found = lower.indexOf(term.toLowerCase());
    if (found !== -1) {
      index = found;
      break;
    }
  }
  if (index === -1) return clampText(flat);
  const start = Math.max(0, index - 90);
  return `${start > 0 ? "…" : ""}${clampText(flat.slice(start, start + 240), 240)}`;
}

export function prismaStudentData(): StudentData {
  return {
    async progress(userId, courseId) {
      const enrollments = await prisma.enrollment.findMany({
        where: { userId, ...(courseId ? { courseId } : {}) },
        include: { course: { select: { id: true, title: true, slug: true } } },
        orderBy: { enrolledAt: "asc" },
      });
      if (enrollments.length === 0) return [];
      const courseIds = enrollments.map((e) => e.courseId);

      // One query for the whole curriculum of every enrolled course, with this student's flags.
      const modules = await prisma.module.findMany({
        where: { courseId: { in: courseIds } },
        orderBy: { position: "asc" },
        include: {
          lessons: {
            orderBy: { position: "asc" },
            include: { progress: { where: { userId }, select: { id: true } } },
          },
        },
      });

      const byCourse = new Map<string, { total: number; done: number; next: ProgressRow["nextLesson"] }>();
      for (const courseId of courseIds) byCourse.set(courseId, { total: 0, done: 0, next: null });
      for (const module of modules) {
        const bucket = byCourse.get(module.courseId);
        if (!bucket) continue;
        for (const lesson of module.lessons) {
          bucket.total += 1;
          const complete = lesson.progress.length > 0;
          if (complete) bucket.done += 1;
          else if (!bucket.next) bucket.next = { id: lesson.id, title: lesson.title, moduleTitle: module.title };
        }
      }

      return enrollments.map((enrollment) => {
        const bucket = byCourse.get(enrollment.courseId) ?? { total: 0, done: 0, next: null };
        return {
          courseId: enrollment.courseId,
          courseTitle: enrollment.course.title,
          courseSlug: enrollment.course.slug,
          lessonPct: percent(bucket.done, bucket.total),
          lessonsDone: bucket.done,
          lessonsTotal: bucket.total,
          completed: Boolean(enrollment.completedAt),
          nextLesson: bucket.next,
        };
      });
    },

    async grades(userId, courseId) {
      const enrollments = await prisma.enrollment.findMany({
        where: { userId, ...(courseId ? { courseId } : {}) },
        include: { course: { select: { id: true, title: true } } },
      });
      if (enrollments.length === 0) return [];
      const courseIds = enrollments.map((e) => e.courseId);

      const [submissions, attempts] = await Promise.all([
        prisma.submission.findMany({
          where: { userId, assignment: { courseId: { in: courseIds } } },
          select: {
            score: true,
            assignment: { select: { title: true, points: true, courseId: true } },
          },
        }),
        prisma.quizAttempt.findMany({
          where: { userId, quiz: { courseId: { in: courseIds } } },
          select: { percent: true, quizId: true, quiz: { select: { title: true, courseId: true } } },
        }),
      ]);

      return enrollments.map((enrollment) => {
        const mine = submissions.filter((s) => s.assignment.courseId === enrollment.courseId);
        const graded = mine.filter((s) => s.score !== null);
        const bestByQuiz = new Map<string, { percent: number; title: string }>();
        for (const attempt of attempts) {
          if (attempt.quiz.courseId !== enrollment.courseId) continue;
          const current = bestByQuiz.get(attempt.quizId);
          if (!current || attempt.percent > current.percent) {
            bestByQuiz.set(attempt.quizId, { percent: attempt.percent, title: attempt.quiz.title });
          }
        }

        let earned = 0;
        let possible = 0;
        const items: GradeRow["lowest"] = [];
        for (const submission of graded) {
          earned += submission.score!;
          possible += submission.assignment.points;
          items.push({
            title: submission.assignment.title,
            kind: "assignment",
            score: percent(submission.score!, submission.assignment.points),
            max: submission.assignment.points,
          });
        }
        for (const quiz of bestByQuiz.values()) {
          earned += quiz.percent;
          possible += 100;
          items.push({ title: quiz.title, kind: "quiz", score: quiz.percent, max: 100 });
        }

        return {
          courseId: enrollment.courseId,
          courseTitle: enrollment.course.title,
          average: possible > 0 ? percent(earned, possible) : null,
          gradedItems: items.length,
          ungradedSubmissions: mine.filter((s) => s.score === null).length,
          lowest: items.sort((a, b) => a.score - b.score).slice(0, 3),
        };
      });
    },

    async pendingWork(userId, withinDays) {
      const now = new Date();
      const horizon = new Date(now.getTime() + withinDays * 86_400_000);
      const enrolled = { course: { enrollments: { some: { userId } } } } as const;

      const [assignments, quizzes] = await Promise.all([
        prisma.assignment.findMany({
          where: { ...enrolled, dueAt: { lte: horizon }, submissions: { none: { userId } } },
          select: {
            id: true,
            title: true,
            dueAt: true,
            points: true,
            course: { select: { title: true, slug: true } },
          },
          orderBy: { dueAt: "asc" },
          take: 12,
        }),
        prisma.quiz.findMany({
          where: { ...enrolled, dueAt: { not: null, lte: horizon }, attempts: { none: { userId } } },
          select: {
            id: true,
            title: true,
            dueAt: true,
            course: { select: { title: true, slug: true } },
          },
          orderBy: { dueAt: "asc" },
          take: 8,
        }),
      ]);

      const rows: PendingWorkRow[] = [
        ...assignments.map((a) => ({
          id: a.id,
          kind: "assignment" as const,
          title: a.title,
          courseTitle: a.course.title,
          courseSlug: a.course.slug,
          dueAt: a.dueAt.toISOString(),
          overdue: a.dueAt.getTime() < now.getTime(),
          points: a.points,
          href: `/learn/${a.course.slug}/assignments/${a.id}`,
        })),
        ...quizzes.map((q) => ({
          id: q.id,
          kind: "quiz" as const,
          title: q.title,
          courseTitle: q.course.title,
          courseSlug: q.course.slug,
          dueAt: q.dueAt!.toISOString(),
          overdue: q.dueAt!.getTime() < now.getTime(),
          points: null,
          href: `/learn/${q.course.slug}/quizzes/${q.id}`,
        })),
      ];
      return rows.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    },

    async searchContent(userId, query, courseId) {
      const terms = query
        .split(/\s+/)
        .map((term) => term.trim())
        .filter((term) => term.length >= 2)
        .slice(0, 4);
      if (terms.length === 0) return [];

      const lessons = await prisma.lesson.findMany({
        where: {
          AND: terms.map((term) => ({ OR: [{ title: { contains: term } }, { content: { contains: term } }] })),
          module: {
            course: {
              ...(courseId ? { id: courseId } : {}),
              // Enrollment is part of the filter: no enrollment, no content.
              enrollments: { some: { userId } },
            },
          },
        },
        select: {
          id: true,
          title: true,
          content: true,
          module: { select: { title: true, course: { select: { title: true, slug: true } } } },
        },
        orderBy: { position: "asc" },
        take: 5,
      });

      return lessons.map<CourseExcerpt>((lesson) => ({
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        moduleTitle: lesson.module.title,
        courseTitle: lesson.module.course.title,
        courseSlug: lesson.module.course.slug,
        excerpt: excerptAround(lesson.content, terms) || lesson.title,
        href: `/learn/${lesson.module.course.slug}/lessons/${lesson.id}`,
      }));
    },
  };
}
