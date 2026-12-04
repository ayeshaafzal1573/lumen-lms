import { prisma } from "@/lib/db";

export const PLAN_TTL_MS = 30 * 60 * 1000;
export const MAX_TASKS = 6;
export const MAX_MINUTES_TOTAL = 120;
export const MAX_REVISIONS = 2;

export type ProposedTask = {
  conceptId?: string;
  lessonId?: string;
  taskType: string;
  title: string;
  durationMinutes: number;
};

export async function validateAndCreatePlan(params: {
  caseId: string;
  revision: number;
  proposedBy: string;
  summary: string;
  tasks: ProposedTask[];
  courseId: string;
}): Promise<{ ok: boolean; error?: string; planId?: string }> {
  if (params.tasks.length === 0 || params.tasks.length > MAX_TASKS) {
    return { ok: false, error: `Task count must be 1..${MAX_TASKS}.` };
  }
  const total = params.tasks.reduce((a, t) => a + (t.durationMinutes || 0), 0);
  if (total > MAX_MINUTES_TOTAL) return { ok: false, error: `Total minutes exceeds ${MAX_MINUTES_TOTAL}.` };

  // Validate concept/lesson refs exist in course.
  const conceptIds = params.tasks.map((t) => t.conceptId).filter(Boolean) as string[];
  const lessonIds = params.tasks.map((t) => t.lessonId).filter(Boolean) as string[];
  if (conceptIds.length) {
    const concepts = await prisma.learningConcept.findMany({ where: { id: { in: conceptIds }, courseId: params.courseId } });
    if (concepts.length !== new Set(conceptIds).size) return { ok: false, error: "Invalid concept reference." };
  }
  if (lessonIds.length) {
    const lessons = await prisma.lesson.findMany({ where: { id: { in: lessonIds }, module: { courseId: params.courseId } } });
    if (lessons.length !== new Set(lessonIds).size) return { ok: false, error: "Invalid lesson reference." };
  }

  const plan = await prisma.interventionPlan.create({
    data: {
      caseId: params.caseId,
      revision: params.revision,
      status: "PROPOSED",
      proposedBy: params.proposedBy,
      summary: params.summary,
      expiresAt: new Date(Date.now() + PLAN_TTL_MS),
      tasks: {
        create: params.tasks.map((t, i) => ({
          conceptId: t.conceptId ?? null,
          lessonId: t.lessonId ?? null,
          taskType: t.taskType,
          title: t.title,
          durationMinutes: t.durationMinutes,
          position: i,
        })),
      },
    },
  });
  return { ok: true, planId: plan.id };
}

export async function approvePlan(params: {
  planId: string;
  expectedVersion: number;
  approverId: string;
}): Promise<{ ok: boolean; error?: string; status?: string }> {
  const plan = await prisma.interventionPlan.findUnique({ where: { id: params.planId } });
  if (!plan) return { ok: false, error: "Plan not found." };
  if (plan.version !== params.expectedVersion) return { ok: false, error: "Stale version." };
  if (plan.status !== "PROPOSED") return { ok: false, error: "Plan not in PROPOSED state." };
  if (plan.expiresAt < new Date()) {
    await prisma.interventionPlan.update({ where: { id: plan.id }, data: { status: "EXPIRED" } });
    return { ok: false, error: "Plan expired." };
  }
  const updated = await prisma.interventionPlan.updateMany({
    where: { id: plan.id, version: params.expectedVersion, status: "PROPOSED" },
    data: { status: "ACTIVE", approvedBy: params.approverId, approvedAt: new Date(), version: { increment: 1 } },
  });
  if (updated.count === 0) return { ok: false, error: "Concurrent modification." };
  return { ok: true, status: "ACTIVE" };
}