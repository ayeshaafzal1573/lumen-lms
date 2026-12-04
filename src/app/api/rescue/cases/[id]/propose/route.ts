import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";
import { validateAndCreatePlan } from "@/lib/rescue/intervention-service";
import { prerequisiteGaps, computeMastery } from "@/lib/rescue/mastery";
import { CaseStatus } from "@/lib/rescue/schemas";
import { transitionCase } from "@/lib/rescue/case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ expectedVersion: z.number().int().min(1).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const c = await prisma.academicSupportCase.findUnique({ where: { id } });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);
  // student owns case or instructor of course
  let allowed = user.role === "ADMIN";
  if (user.role === "STUDENT") allowed = c.studentId === user.id;
  if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: c.courseId, instructorId: user.id } });
    allowed = !!course;
  }
  if (!allowed) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body ?? {});
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  // Determine next revision.
  const lastPlan = await prisma.interventionPlan.findFirst({ where: { caseId: id }, orderBy: { revision: "desc" } });
  const revision = (lastPlan?.revision ?? 0) + 1;
  if (revision > 3) return jsonResponse({ requestId, error: "max_revisions" }, 409);

  // Build concept list + mastery map.
  const concepts = await prisma.learningConcept.findMany({ where: { courseId: c.courseId } });
  const masteryRows = await prisma.studentConceptMastery.findMany({ where: { studentId: c.studentId } });
  const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, { score: m.score, status: m.status }]));
  const edges = await prisma.conceptPrerequisite.findMany({ where: { conceptId: { in: concepts.map((x) => x.id) } } });
  const gaps = prerequisiteGaps({ concepts: concepts.map((x) => ({ id: x.id, title: x.title, courseId: x.courseId, lessonId: x.lessonId })), edges: edges.map((e) => ({ conceptId: e.conceptId, prerequisiteId: e.prerequisiteId })), mastery: masteryMap });

  // Tasks: for each weak concept with a lesson, add review task.
  const tasks: { conceptId?: string; lessonId?: string; taskType: string; title: string; durationMinutes: number }[] = [];
  const weakConcepts = concepts.filter((con) => {
    const m = masteryMap.get(con.id);
    return !m || m.status === "UNKNOWN" || m.status === "EMERGING" || m.status === "DEVELOPING";
  });
  for (const con of weakConcepts.slice(0, 5)) {
    tasks.push({
      conceptId: con.id,
      lessonId: con.lessonId ?? undefined,
      taskType: "REVIEW",
      title: `Review: ${con.title}`,
      durationMinutes: 20,
    });
  }
  if (tasks.length === 0) {
    // fallback: first concept
    if (concepts[0]) tasks.push({ conceptId: concepts[0].id, lessonId: concepts[0].lessonId ?? undefined, taskType: "REVIEW", title: `Review: ${concepts[0].title}`, durationMinutes: 20 });
  }

  const result = await validateAndCreatePlan({
    caseId: id,
    revision,
    proposedBy: user.id,
    summary: `Support plan targeting ${tasks.length} concept(s).`,
    tasks,
    courseId: c.courseId,
  });
  if (!result.ok) return jsonResponse({ requestId, error: result.error }, 422);

  // transition case to PLAN_PROPOSED if possible
  if (c.status === "DETECTED" || c.status === "DIAGNOSTIC_READY" || c.status === "NEEDS_REVIEW") {
    await transitionCase({ caseId: id, expectedVersion: c.version, to: "PLAN_PROPOSED" as any, actorType: user.role, actorId: user.id, requestId });
  }

  return jsonResponse({ requestId, planId: result.planId, revision });
}