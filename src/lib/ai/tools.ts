/*
 * The agent's read-only tools, one set per role.
 *
 * Two rules are enforced here, not in the prompt:
 *  1. The identity comes from the verified session (never from tool arguments). Tool arguments
 *     are parsed with *strict* schemas, so a model that tries to pass `student_id` / `user_id`
 *     gets a validation error instead of another person's data.
 *  2. A role can only call the tools in its own set, and every query in the data layer is
 *     filtered by that identity, so even a hand-crafted call cannot reach a course or a person
 *     the signed-in user is not entitled to see.
 */
import { z } from "zod";
import type { ToolDefinition } from "./provider";

export type AgentRole = "STUDENT" | "INSTRUCTOR" | "ADMIN" | "PARENT";

export type NextLesson = { id: string; title: string; moduleTitle: string };

export type ProgressRow = {
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  lessonPct: number;
  lessonsDone: number;
  lessonsTotal: number;
  completed: boolean;
  nextLesson: NextLesson | null;
};

export type GradeRow = {
  courseId: string;
  courseTitle: string;
  average: number | null;
  gradedItems: number;
  ungradedSubmissions: number;
  lowest: { title: string; kind: "assignment" | "quiz"; score: number; max: number }[];
};

export type PendingWorkRow = {
  id: string;
  kind: "assignment" | "quiz";
  title: string;
  courseTitle: string;
  courseSlug: string;
  dueAt: string;
  overdue: boolean;
  points: number | null;
  href: string;
};

export type CourseExcerpt = {
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  courseTitle: string;
  courseSlug: string;
  excerpt: string;
  href: string;
};

export type SourceRef = { title: string; courseTitle: string; href: string };

/** The student data surface. Implemented with Prisma in lms-data.ts, faked in tests. */
export interface StudentData {
  progress(userId: string, courseId?: string): Promise<ProgressRow[]>;
  grades(userId: string, courseId?: string): Promise<GradeRow[]>;
  pendingWork(userId: string, withinDays: number): Promise<PendingWorkRow[]>;
  searchContent(userId: string, query: string, courseId?: string): Promise<CourseExcerpt[]>;
  attendanceSummary?(userId: string, courseId?: string, days?: number): Promise<{ attended: number; eligible: number; sessions: number }>;
  assessmentEvidence?(userId: string, courseId?: string): Promise<{ earned: number; possible: number; count: number; ungraded: number }>;
  supportCase?(userId: string): Promise<{ id: string; status: string; supportScore: number | null; reasons: string[] } | null>;
  conceptMastery?(userId: string, courseId?: string): Promise<{ conceptId: string; title: string; status: string; score: number | null; evidenceCount: number }[]>;
}

/* ── Teaching / administration / guardianship surface ──────────────── */

export type CourseHealthRow = {
  courseId: string;
  courseTitle: string;
  status: string;
  instructorName: string;
  students: number;
  lessons: number;
  avgLessonPct: number;
  avgGrade: number | null;
  ungraded: number;
  studentsWithOverdue: number;
};

export type RosterRow = {
  studentName: string;
  lessonPct: number;
  lessonsDone: number;
  lessonsTotal: number;
  avgGrade: number | null;
  missingAssignments: number;
  lastActiveAt: string | null;
};

export type UngradedRow = {
  studentName: string;
  courseTitle: string;
  assignmentTitle: string;
  submittedAt: string;
  daysWaiting: number;
};

export type DeadlineRow = {
  id: string;
  kind: "assignment" | "quiz";
  title: string;
  courseTitle: string;
  dueAt: string;
  submitted: number;
  total: number;
  overdue: boolean;
};

export type InstitutionRow = {
  students: number;
  instructors: number;
  admins: number;
  parents: number;
  publishedCourses: number;
  draftCourses: number;
  enrollments: number;
  ungradedSubmissions: number;
  assignmentsWithNoSubmissions: number;
};

export type ChildRow = {
  studentName: string;
  courses: { courseTitle: string; lessonPct: number; average: number | null; nextLesson: string | null }[];
  missingWork: number;
  average: number | null;
};

export type ChildWorkRow = {
  studentName: string;
  items: { title: string; kind: "assignment" | "quiz"; courseTitle: string; dueAt: string; overdue: boolean }[];
};

export type StaffScope = { role: AgentRole; userId: string };

export interface StaffData {
  courseHealth(scope: StaffScope, courseId?: string): Promise<CourseHealthRow[]>;
  roster(scope: StaffScope, courseId: string): Promise<RosterRow[]>;
  ungraded(scope: StaffScope, courseId?: string): Promise<UngradedRow[]>;
  deadlines(scope: StaffScope, withinDays: number): Promise<DeadlineRow[]>;
  searchContent(scope: StaffScope, query: string, courseId?: string): Promise<CourseExcerpt[]>;
  institution(): Promise<InstitutionRow>;
  children(parentId: string): Promise<ChildRow[]>;
  childWork(parentId: string, withinDays: number): Promise<ChildWorkRow[]>;
  interventionQueue?(scope: StaffScope, courseId: string): Promise<{ studentName: string; caseId: string; status: string; supportScore: number | null; reasons: string[] }[]>;
  courseConcepts?(scope: StaffScope, courseId: string): Promise<{ conceptId: string; title: string; mastered: number; developing: number; emerging: number; unknown: number }[]>;
}

/* ── Tool schemas ──────────────────────────────────────────────────── */

const courseArg = {
  course_id: { type: "string", description: "Optional course id to narrow the result to one course." },
};

const searchTool: ToolDefinition = {
  type: "function",
  function: {
    name: "search_course_content",
    description:
      "Search lesson text in the courses you can see. Returns short excerpts with lesson references for citations.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords to look for, e.g. 'SQL joins'." },
        course_id: { type: "string", description: "Optional course id to search only that course." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
};

const attendanceTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_attendance_summary",
    description: "Attendance for the signed-in student in one course over the last N days: attended/eligible sessions.",
    parameters: {
      type: "object",
      properties: { ...courseArg, days: { type: "integer", minimum: 1, maximum: 90, description: "Lookback window in days. Default 30." } },
      additionalProperties: false,
    },
  },
};

const assessmentTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_assessment_evidence",
    description: "Graded assessment evidence for the signed-in student: earned/possible points and ungraded count.",
    parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
  },
};

const supportCaseTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_my_support_case",
    description: "The signed-in student's current academic support case status, score and reasons, if any.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
};

const conceptMasteryTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_concept_mastery",
    description: "Concept mastery for the signed-in student in a course: status, score and evidence count per concept.",
    parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
  },
};

export const STUDENT_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_student_progress",
      description:
        "Lesson progress for the signed-in student's enrolled courses: completion per course and the next incomplete lesson.",
      parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_student_grades",
      description:
        "Graded assignment and quiz results for the signed-in student: averages and the lowest-scoring items (evidence for weak topics).",
      parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pending_assignments",
      description:
        "Assignments and quizzes the student has not submitted or attempted yet, with due dates. Includes overdue work.",
      parameters: {
        type: "object",
        properties: { days: { type: "integer", minimum: 1, maximum: 60, description: "How far ahead to look, in days. Default 14." } },
        additionalProperties: false,
      },
    },
  },
  searchTool,
  attendanceTool,
  assessmentTool,
  supportCaseTool,
  conceptMasteryTool,
];

const courseHealthTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_course_health",
    description:
      "One row per course you can see: enrolled students, lessons, average lesson completion, average grade, ungraded submissions and how many students have overdue work.",
    parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
  },
};

const ungradedTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_ungraded_submissions",
    description: "Submitted work that has no score yet, oldest first, with how long it has been waiting.",
    parameters: { type: "object", properties: { ...courseArg }, additionalProperties: false },
  },
};

const deadlinesTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_upcoming_deadlines",
    description:
      "Assignments and quizzes coming due (overdue included) with how many enrolled students have submitted so far.",
    parameters: {
      type: "object",
      properties: { days: { type: "integer", minimum: 1, maximum: 60, description: "How far ahead to look, in days. Default 14." } },
      additionalProperties: false,
    },
  },
};

const interventionQueueTool: ToolDefinition = {
  type: "function",
  function: {
    name: "get_course_intervention_queue",
    description: "Support cases for a course you teach: students with support suggested, status and reasons.",
    parameters: {
      type: "object",
      properties: { course_id: { type: "string", description: "The course to inspect." } },
      required: ["course_id"],
      additionalProperties: false,
    },
  },
};

export const INSTRUCTOR_TOOLS: ToolDefinition[] = [
  courseHealthTool,
  {
    type: "function",
    function: {
      name: "get_course_roster",
      description:
        "Per-student view of one course you teach: lesson completion, average grade, missing assignments and last activity.",
      parameters: {
        type: "object",
        properties: {
          course_id: { type: "string", description: "The course to inspect." },
        },
        required: ["course_id"],
        additionalProperties: false,
      },
    },
  },
  ungradedTool,
  deadlinesTool,
  searchTool,
  interventionQueueTool,
];

export const ADMIN_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_institution_overview",
      description: "Counts for the whole institution: people by role, courses by status, enrollments, ungraded submissions.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  courseHealthTool,
  ungradedTool,
  deadlinesTool,
];

export const PARENT_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_children_overview",
      description:
        "The linked children of the signed-in guardian: per-course completion, average grade and number of missing pieces of work.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_children_missing_work",
      description: "Missing or upcoming work for the linked children, with due dates and overdue flags.",
      parameters: {
        type: "object",
        properties: { days: { type: "integer", minimum: 1, maximum: 60, description: "How far ahead to look, in days. Default 14." } },
        additionalProperties: false,
      },
    },
  },
];

/** Kept for the student page and its tests. */
export const MENTOR_TOOLS: ToolDefinition[] = STUDENT_TOOLS;

export function toolsForRole(role: AgentRole): ToolDefinition[] {
  switch (role) {
    case "INSTRUCTOR":
      return INSTRUCTOR_TOOLS;
    case "ADMIN":
      return ADMIN_TOOLS;
    case "PARENT":
      return PARENT_TOOLS;
    default:
      return STUDENT_TOOLS;
  }
}

/* ── Argument parsing & execution ──────────────────────────────────── */

const progressArgs = z.strictObject({ course_id: z.string().min(1).max(64).optional() });
const gradeArgs = z.strictObject({ course_id: z.string().min(1).max(64).optional() });
const pendingArgs = z.strictObject({ days: z.number().int().min(1).max(60).optional() });
const searchArgs = z.strictObject({
  query: z.string().trim().min(2).max(200),
  course_id: z.string().min(1).max(64).optional(),
});
const rosterArgs = z.strictObject({ course_id: z.string().min(1).max(64) });

export type ToolOutcome =
  | { ok: true; result: unknown; sources?: SourceRef[] }
  | { ok: false; error: string };

export type ToolContext = {
  userId: string;
  role?: AgentRole;
  data: StudentData;
  staff?: StaffData;
};

function parseArguments(raw: string): unknown {
  if (!raw.trim()) return {};
  return JSON.parse(raw) as unknown;
}

function staffUnavailable(): ToolOutcome {
  return { ok: false, error: "That tool is not available to this account." };
}

/** Executes one model tool call. Never throws: failures become a tool message the model can read. */
export async function executeTool(name: string, rawArguments: string, ctx: ToolContext): Promise<ToolOutcome> {
  const role = ctx.role ?? "STUDENT";
  const allowed = new Set(toolsForRole(role).map((tool) => tool.function.name));
  if (!allowed.has(name)) return { ok: false, error: `Unknown tool: ${name}` };

  let args: unknown;
  try {
    args = parseArguments(rawArguments);
  } catch {
    return { ok: false, error: "Arguments must be valid JSON." };
  }

  const staff = ctx.staff;
  const scope: StaffScope = { role, userId: ctx.userId };

  switch (name) {
    case "get_student_progress": {
      const parsed = progressArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: only an optional course_id is allowed." };
      const rows = await ctx.data.progress(ctx.userId, parsed.data.course_id);
      return { ok: true, result: { courses: rows, note: rows.length === 0 ? "The student is not enrolled in any course." : undefined } };
    }
    case "get_student_grades": {
      const parsed = gradeArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: only an optional course_id is allowed." };
      const rows = await ctx.data.grades(ctx.userId, parsed.data.course_id);
      return { ok: true, result: { courses: rows, note: rows.length === 0 ? "No graded work yet." : undefined } };
    }
    case "get_pending_assignments": {
      const parsed = pendingArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: days must be an integer between 1 and 60." };
      const days = parsed.data.days ?? 14;
      const rows = await ctx.data.pendingWork(ctx.userId, days);
      return { ok: true, result: { withinDays: days, items: rows } };
    }
    case "search_course_content": {
      const parsed = searchArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: a query of 2–200 characters is required." };
      const rows = staff
        ? await staff.searchContent(scope, parsed.data.query, parsed.data.course_id)
        : await ctx.data.searchContent(ctx.userId, parsed.data.query, parsed.data.course_id);
      const sources: SourceRef[] = rows.slice(0, 3).map((row) => ({
        title: row.lessonTitle,
        courseTitle: row.courseTitle,
        href: row.href,
      }));
      return { ok: true, result: { query: parsed.data.query, results: rows }, sources };
    }
    case "get_course_health": {
      if (!staff) return staffUnavailable();
      const parsed = progressArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: only an optional course_id is allowed." };
      const rows = await staff.courseHealth(scope, parsed.data.course_id);
      return { ok: true, result: { courses: rows } };
    }
    case "get_course_roster": {
      if (!staff) return staffUnavailable();
      const parsed = rosterArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: course_id is required." };
      const rows = await staff.roster(scope, parsed.data.course_id);
      return {
        ok: true,
        result: {
          courseId: parsed.data.course_id,
          students: rows,
          note:
            rows.length === 0
              ? "No students for that course id. Call get_course_health first and use one of its courseId values."
              : undefined,
        },
      };
    }
    case "get_ungraded_submissions": {
      if (!staff) return staffUnavailable();
      const parsed = progressArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: only an optional course_id is allowed." };
      const rows = await staff.ungraded(scope, parsed.data.course_id);
      return { ok: true, result: { count: rows.length, oldestFirst: rows.slice(0, 20) } };
    }
    case "get_upcoming_deadlines": {
      if (!staff) return staffUnavailable();
      const parsed = pendingArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: days must be an integer between 1 and 60." };
      const days = parsed.data.days ?? 14;
      const rows = await staff.deadlines(scope, days);
      return { ok: true, result: { withinDays: days, items: rows } };
    }
    case "get_institution_overview": {
      if (!staff) return staffUnavailable();
      if (role !== "ADMIN") return staffUnavailable();
      return { ok: true, result: await staff.institution() };
    }
    case "get_children_overview": {
      if (!staff) return staffUnavailable();
      const rows = await staff.children(ctx.userId);
      return { ok: true, result: { children: rows } };
    }
    case "get_children_missing_work": {
      if (!staff) return staffUnavailable();
      const parsed = pendingArgs.safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: days must be an integer between 1 and 60." };
      const days = parsed.data.days ?? 14;
      const rows = await staff.childWork(ctx.userId, days);
      return { ok: true, result: { withinDays: days, children: rows } };
    }
    case "get_attendance_summary": {
      const parsed = z.strictObject({ course_id: z.string().min(1).max(64).optional(), days: z.number().int().min(1).max(90).optional() }).safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments." };
      if (!ctx.data.attendanceSummary) return { ok: false, error: "Attendance data unavailable." };
      const res = await ctx.data.attendanceSummary(ctx.userId, parsed.data.course_id, parsed.data.days ?? 30);
      return { ok: true, result: res };
    }
    case "get_assessment_evidence": {
      const parsed = z.strictObject({ course_id: z.string().min(1).max(64).optional() }).safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments." };
      if (!ctx.data.assessmentEvidence) return { ok: false, error: "Assessment data unavailable." };
      const res = await ctx.data.assessmentEvidence(ctx.userId, parsed.data.course_id);
      return { ok: true, result: res };
    }
    case "get_my_support_case": {
      if (!ctx.data.supportCase) return { ok: false, error: "Support case data unavailable." };
      const res = await ctx.data.supportCase(ctx.userId);
      return { ok: true, result: res ?? { status: "NONE" } };
    }
    case "get_concept_mastery": {
      const parsed = z.strictObject({ course_id: z.string().min(1).max(64).optional() }).safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments." };
      if (!ctx.data.conceptMastery) return { ok: false, error: "Mastery data unavailable." };
      const res = await ctx.data.conceptMastery(ctx.userId, parsed.data.course_id);
      return { ok: true, result: { concepts: res } };
    }
    case "get_course_intervention_queue": {
      if (!staff) return staffUnavailable();
      const parsed = z.strictObject({ course_id: z.string().min(1).max(64) }).safeParse(args);
      if (!parsed.success) return { ok: false, error: "Invalid arguments: course_id required." };
      if (!staff.interventionQueue) return { ok: false, error: "Intervention queue unavailable." };
      const scope: StaffScope = { role, userId: ctx.userId };
      const rows = await staff.interventionQueue(scope, parsed.data.course_id);
      return { ok: true, result: { courseId: parsed.data.course_id, cases: rows } };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}
