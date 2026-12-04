import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ phase: z.enum(["BASELINE", "FOLLOW_UP", "PRACTICE"]).default("BASELINE") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const c = await prisma.academicSupportCase.findUnique({ where: { id } });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);
  if (user.role !== "STUDENT" || c.studentId !== user.id) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body ?? {});
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  // Reuse in-progress attempt for same phase.
  const existing = await prisma.diagnosticAttempt.findFirst({
    where: { caseId: id, studentId: user.id, phase: parsed.data.phase, status: "IN_PROGRESS" },
  });
  if (existing) {
    return jsonResponse({ requestId, attemptId: existing.id });
  }

  // Select concepts: weak mastery for student in this course.
  const concepts = await prisma.learningConcept.findMany({ where: { courseId: c.courseId } });
  const mastery = await prisma.studentConceptMastery.findMany({ where: { studentId: user.id } });
  const masteryMap = new Map(mastery.map((m) => [m.conceptId, m]));
  const weakConceptIds = concepts
    .filter((con) => {
      const m = masteryMap.get(con.id);
      return !m || m.status === "UNKNOWN" || m.status === "EMERGING";
    })
    .map((con) => con.id);

  // Candidate concepts include weak + their prerequisites.
  const edges = await prisma.conceptPrerequisite.findMany({ where: { conceptId: { in: weakConceptIds } } });
  const candidateSet = new Set([...weakConceptIds, ...edges.map((e) => e.prerequisiteId)]);

  // Reviewed questions for candidate concepts.
  const questions = await prisma.diagnosticQuestion.findMany({
    where: { conceptId: { in: [...candidateSet] }, reviewStatus: "REVIEWED" },
    take: 8,
  });

  // If follow-up, exclude questions used in baseline attempts.
  let pool = questions;
  if (parsed.data.phase === "FOLLOW_UP") {
    const baselineAttempts = await prisma.diagnosticAttempt.findMany({ where: { caseId: id, phase: "BASELINE" } });
    const usedQ = new Set<string>();
    for (const a of baselineAttempts) {
      const resps = await prisma.diagnosticResponse.findMany({ where: { attemptId: a.id } });
      for (const r of resps) usedQ.add(r.questionId);
    }
    pool = questions.filter((q) => !usedQ.has(q.id));
  }

  if (pool.length < 3) {
    return jsonResponse({ requestId, error: "insufficient_questions" }, 422);
  }

  const selected = pool.slice(0, 8);
  const attempt = await prisma.diagnosticAttempt.create({
    data: { studentId: user.id, caseId: id, phase: parsed.data.phase, status: "IN_PROGRESS", assessmentVersion: 1 },
  });
  // Return questions without answer keys.
  const publicQuestions = selected.map((q) => ({
    id: q.id,
    conceptId: q.conceptId,
    prompt: q.prompt,
    type: q.type,
    options: JSON.parse(q.options),
    difficulty: q.difficulty,
  }));

  return jsonResponse({ requestId, attemptId: attempt.id, questions: publicQuestions });
}