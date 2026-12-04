/*
 * Prisma implementation of the teaching / administration / guardianship data surface.
 *
 * Access is structural, not prompt-based:
 *  - an instructor can only read courses whose instructorId is their own id,
 *  - an admin reads institution-wide aggregates and any course,
 *  - a guardian reads only the students linked to them through ParentLink.
 */
import { prisma } from "@/lib/db";
import { percent } from "@/lib/utils";
import { prismaStudentData } from "./lms-data";
import type {
  ChildRow,
  ChildWorkRow,
  CourseExcerpt,
  CourseHealthRow,
  DeadlineRow,
  RosterRow,
  StaffData,
  StaffScope,
  UngradedRow,
} from "./tools";

const DAY_MS = 86_400_000;

function clampText(value: string, max = 240) {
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
  return `${start > 0 ? "…" : ""}${clampText(flat.slice(start, start + 240))}`;
}

function termsOf(query: string) {
  return query
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .slice(0, 4);
}

/** Course ids the signed-in person may inspect. Instructors are pinned to their own courses. */
async function allowedCourseIds(scope: StaffScope, courseId?: string) {
  if (scope.role === "PARENT") return [];
  const rows = await prisma.course.findMany({
    where: {
      ...(scope.role === "INSTRUCTOR" ? { instructorId: scope.userId } : {}),
      ...(courseId ? { id: courseId } : {}),
    },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

export function prismaStaffData(): StaffData {
  return {
    async courseHealth(scope, courseId) {
      const courses = await prisma.course.findMany({
        where: {
          ...(scope.role === "INSTRUCTOR" ? { instructorId: scope.userId } : {}),
          ...(courseId ? { id: courseId } : {}),
        },
        select: { id: true, title: true, status: true, instructor: { select: { name: true } } },
        orderBy: { title: "asc" },
        take: 40,
      });
      if (courses.length === 0) return [];
      const ids = courses.map((course) => course.id);
      const now = new Date();

      const [lessons, enrollments, progress, graded, ungradedRows, overdueAssignments] = await Promise.all([
        prisma.lesson.findMany({ where: { module: { courseId: { in: ids } } }, select: { module: { select: { courseId: true } } } }),
        prisma.enrollment.findMany({ where: { courseId: { in: ids } }, select: { courseId: true, userId: true } }),
        prisma.lessonProgress.findMany({
          where: { lesson: { module: { courseId: { in: ids } } } },
          select: { userId: true, lesson: { select: { module: { select: { courseId: true } } } } },
        }),
        prisma.submission.findMany({
          where: { assignment: { courseId: { in: ids } }, score: { not: null } },
          select: { score: true, assignment: { select: { courseId: true, points: true } } },
        }),
        prisma.submission.findMany({
          where: { assignment: { courseId: { in: ids } }, score: null },
          select: { assignment: { select: { courseId: true } } },
        }),
        prisma.assignment.findMany({
          where: { courseId: { in: ids }, dueAt: { lt: now } },
          select: { courseId: true, submissions: { select: { userId: true } } },
        }),
      ]);

      const lessonsByCourse = new Map<string, number>();
      for (const lesson of lessons) bump(lessonsByCourse, lesson.module.courseId);

      const studentsByCourse = new Map<string, Set<string>>();
      for (const enrollment of enrollments) {
        const set = studentsByCourse.get(enrollment.courseId) ?? new Set<string>();
        set.add(enrollment.userId);
        studentsByCourse.set(enrollment.courseId, set);
      }

      const doneByCourse = new Map<string, number>();
      for (const row of progress) bump(doneByCourse, row.lesson.module.courseId);

      const gradeByCourse = new Map<string, { sum: number; count: number }>();
      for (const row of graded) {
        const bucket = gradeByCourse.get(row.assignment.courseId) ?? { sum: 0, count: 0 };
        bucket.sum += percent(row.score ?? 0, Math.max(1, row.assignment.points));
        bucket.count += 1;
        gradeByCourse.set(row.assignment.courseId, bucket);
      }

      const ungradedByCourse = new Map<string, number>();
      for (const row of ungradedRows) bump(ungradedByCourse, row.assignment.courseId);

      const overdueByCourse = new Map<string, Set<string>>();
      for (const assignment of overdueAssignments) {
        const students = studentsByCourse.get(assignment.courseId) ?? new Set<string>();
        const submitted = new Set(assignment.submissions.map((submission) => submission.userId));
        const missing = overdueByCourse.get(assignment.courseId) ?? new Set<string>();
        for (const studentId of students) if (!submitted.has(studentId)) missing.add(studentId);
        overdueByCourse.set(assignment.courseId, missing);
      }

      return courses.map<CourseHealthRow>((course) => {
        const students = studentsByCourse.get(course.id)?.size ?? 0;
        const lessonCount = lessonsByCourse.get(course.id) ?? 0;
        const grade = gradeByCourse.get(course.id);
        return {
          courseId: course.id,
          courseTitle: course.title,
          status: course.status,
          instructorName: course.instructor.name,
          students,
          lessons: lessonCount,
          avgLessonPct: students > 0 && lessonCount > 0 ? percent(doneByCourse.get(course.id) ?? 0, students * lessonCount) : 0,
          avgGrade: grade && grade.count > 0 ? Math.round(grade.sum / grade.count) : null,
          ungraded: ungradedByCourse.get(course.id) ?? 0,
          studentsWithOverdue: overdueByCourse.get(course.id)?.size ?? 0,
        };
      });
    },

    async roster(scope, courseId) {
      const allowed = await allowedCourseIds(scope, courseId);
      if (!allowed.includes(courseId)) return [];

      const enrollments = await prisma.enrollment.findMany({
        where: { courseId },
        select: { userId: true, user: { select: { name: true, lastSeenAt: true } } },
        orderBy: { enrolledAt: "asc" },
        take: 80,
      });
      if (enrollments.length === 0) return [];
      const userIds = enrollments.map((enrollment) => enrollment.userId);

      const [lessonTotal, progress, graded, assignments, submitted] = await Promise.all([
        prisma.lesson.count({ where: { module: { courseId } } }),
        prisma.lessonProgress.findMany({
          where: { userId: { in: userIds }, lesson: { module: { courseId } } },
          select: { userId: true },
        }),
        prisma.submission.findMany({
          where: { userId: { in: userIds }, assignment: { courseId }, score: { not: null } },
          select: { userId: true, score: true, assignment: { select: { points: true } } },
        }),
        prisma.assignment.findMany({ where: { courseId }, select: { id: true } }),
        prisma.submission.findMany({
          where: { userId: { in: userIds }, assignment: { courseId } },
          select: { userId: true, assignmentId: true },
        }),
      ]);

      const doneByUser = new Map<string, number>();
      for (const row of progress) bump(doneByUser, row.userId);

      const gradesByUser = new Map<string, { sum: number; count: number }>();
      for (const row of graded) {
        const bucket = gradesByUser.get(row.userId) ?? { sum: 0, count: 0 };
        bucket.sum += percent(row.score ?? 0, Math.max(1, row.assignment.points));
        bucket.count += 1;
        gradesByUser.set(row.userId, bucket);
      }

      const submittedByUser = new Map<string, Set<string>>();
      for (const row of submitted) {
        const set = submittedByUser.get(row.userId) ?? new Set<string>();
        set.add(row.assignmentId);
        submittedByUser.set(row.userId, set);
      }

      return enrollments.map<RosterRow>((enrollment) => {
        const done = doneByUser.get(enrollment.userId) ?? 0;
        const grade = gradesByUser.get(enrollment.userId);
        return {
          studentName: enrollment.user.name,
          lessonPct: lessonTotal > 0 ? percent(done, lessonTotal) : 0,
          lessonsDone: done,
          lessonsTotal: lessonTotal,
          avgGrade: grade && grade.count > 0 ? Math.round(grade.sum / grade.count) : null,
          missingAssignments: Math.max(0, assignments.length - (submittedByUser.get(enrollment.userId)?.size ?? 0)),
          lastActiveAt: enrollment.user.lastSeenAt ? enrollment.user.lastSeenAt.toISOString() : null,
        };
      });
    },

    async ungraded(scope, courseId) {
      const ids = await allowedCourseIds(scope, courseId);
      if (ids.length === 0) return [];
      const now = Date.now();
      const rows = await prisma.submission.findMany({
        where: { score: null, assignment: { courseId: { in: ids } } },
        select: {
          submittedAt: true,
          user: { select: { name: true } },
          assignment: { select: { title: true, course: { select: { title: true } } } },
        },
        orderBy: { submittedAt: "asc" },
        take: 40,
      });
      return rows.map<UngradedRow>((row) => ({
        studentName: row.user.name,
        courseTitle: row.assignment.course.title,
        assignmentTitle: row.assignment.title,
        submittedAt: row.submittedAt.toISOString(),
        daysWaiting: Math.max(0, Math.floor((now - row.submittedAt.getTime()) / DAY_MS)),
      }));
    },

    async deadlines(scope, withinDays) {
      const ids = await allowedCourseIds(scope);
      if (ids.length === 0) return [];
      const now = new Date();
      const horizon = new Date(now.getTime() + withinDays * DAY_MS);

      const [assignments, quizzes, totals] = await Promise.all([
        prisma.assignment.findMany({
          where: { courseId: { in: ids }, dueAt: { lte: horizon } },
          select: {
            id: true,
            title: true,
            dueAt: true,
            courseId: true,
            course: { select: { title: true } },
            _count: { select: { submissions: true } },
          },
          orderBy: { dueAt: "asc" },
          take: 20,
        }),
        prisma.quiz.findMany({
          where: { courseId: { in: ids }, dueAt: { not: null, lte: horizon } },
          select: {
            id: true,
            title: true,
            dueAt: true,
            courseId: true,
            course: { select: { title: true } },
            _count: { select: { attempts: true } },
          },
          orderBy: { dueAt: "asc" },
          take: 12,
        }),
        prisma.enrollment.groupBy({ by: ["courseId"], where: { courseId: { in: ids } }, _count: { _all: true } }),
      ]);

      const studentsPerCourse = new Map<string, number>();
      for (const row of totals) studentsPerCourse.set(row.courseId, row._count._all);

      const rows: DeadlineRow[] = [
        ...assignments.map<DeadlineRow>((row) => ({
          id: row.id,
          kind: "assignment",
          title: row.title,
          courseTitle: row.course.title,
          dueAt: row.dueAt.toISOString(),
          submitted: row._count.submissions,
          total: studentsPerCourse.get(row.courseId) ?? 0,
          overdue: row.dueAt.getTime() < now.getTime(),
        })),
        ...quizzes.map<DeadlineRow>((row) => ({
          id: row.id,
          kind: "quiz",
          title: row.title,
          courseTitle: row.course.title,
          dueAt: row.dueAt!.toISOString(),
          submitted: row._count.attempts,
          total: studentsPerCourse.get(row.courseId) ?? 0,
          overdue: row.dueAt!.getTime() < now.getTime(),
        })),
      ];
      return rows.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    },

    async searchContent(scope, query, courseId) {
      const terms = termsOf(query);
      if (terms.length === 0) return [];
      const ids = await allowedCourseIds(scope, courseId);
      if (ids.length === 0) return [];

      const lessons = await prisma.lesson.findMany({
        where: {
          AND: terms.map((term) => ({ OR: [{ title: { contains: term } }, { content: { contains: term } }] })),
          module: { courseId: { in: ids } },
        },
        select: {
          id: true,
          title: true,
          content: true,
          module: { select: { title: true, course: { select: { title: true, slug: true } } } },
        },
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

    async institution() {
      const now = new Date();
      const [roles, published, draft, enrollments, ungraded, noSubmissions] = await Promise.all([
        prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
        prisma.course.count({ where: { status: "PUBLISHED" } }),
        prisma.course.count({ where: { status: "DRAFT" } }),
        prisma.enrollment.count(),
        prisma.submission.count({ where: { score: null } }),
        prisma.assignment.count({ where: { dueAt: { lt: now }, submissions: { none: {} } } }),
      ]);
      const countOf = (role: string) => roles.find((row) => row.role === role)?._count._all ?? 0;
      return {
        students: countOf("STUDENT"),
        instructors: countOf("INSTRUCTOR"),
        admins: countOf("ADMIN"),
        parents: countOf("PARENT"),
        publishedCourses: published,
        draftCourses: draft,
        enrollments,
        ungradedSubmissions: ungraded,
        assignmentsWithNoSubmissions: noSubmissions,
      };
    },

    async children(parentId) {
      const links = await prisma.parentLink.findMany({
        where: { parentId },
        select: { student: { select: { id: true, name: true } } },
      });
      if (links.length === 0) return [];
      const students = prismaStudentData();

      return Promise.all(
        links.map<Promise<ChildRow>>(async (link) => {
          const [progress, grades, pending] = await Promise.all([
            students.progress(link.student.id),
            students.grades(link.student.id),
            students.pendingWork(link.student.id, 30),
          ]);
          const averages = grades.map((row) => row.average).filter((value): value is number => value !== null);
          const average = averages.length > 0 ? Math.round(averages.reduce((sum, value) => sum + value, 0) / averages.length) : null;
          return {
            studentName: link.student.name,
            courses: progress.map((row) => ({
              courseTitle: row.courseTitle,
              lessonPct: row.lessonPct,
              average: grades.find((grade) => grade.courseId === row.courseId)?.average ?? null,
              nextLesson: row.nextLesson ? row.nextLesson.title : null,
            })),
            missingWork: pending.length,
            average,
          };
        }),
      );
    },

    async childWork(parentId, withinDays) {
      const links = await prisma.parentLink.findMany({
        where: { parentId },
        select: { student: { select: { id: true, name: true } } },
      });
      if (links.length === 0) return [];
      const students = prismaStudentData();

      return Promise.all(
        links.map<Promise<ChildWorkRow>>(async (link) => {
          const pending = await students.pendingWork(link.student.id, withinDays);
          return {
            studentName: link.student.name,
            items: pending.map((row) => ({
              title: row.title,
              kind: row.kind,
              courseTitle: row.courseTitle,
              dueAt: row.dueAt,
              overdue: row.overdue,
            })),
          };
        }),
      );
    },
  };
}
