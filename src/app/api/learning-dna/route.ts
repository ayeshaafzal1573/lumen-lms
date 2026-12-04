import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId");
  if (!courseId) return jsonResponse({ requestId, error: "courseId_required" }, 400);

  // access check
  let allowed = user.role === "ADMIN";
  if (user.role === "STUDENT") {
    const enr = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } });
    allowed = !!enr;
  }
  if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: courseId, instructorId: user.id } });
    allowed = !!course;
  }
  if (user.role === "PARENT") allowed = false;
  if (!allowed) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const concepts = await prisma.learningConcept.findMany({ where: { courseId } });
  const edges = await prisma.conceptPrerequisite.findMany({ where: { conceptId: { in: concepts.map((c) => c.id) } } });
  const mastery = user.role === "STUDENT"
    ? await prisma.studentConceptMastery.findMany({ where: { studentId: user.id } })
    : [];

  return jsonResponse({
    requestId,
    concepts: concepts.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      lessonId: c.lessonId,
      reviewStatus: c.reviewStatus,
    })),
    edges: edges.map((e) => ({ conceptId: e.conceptId, prerequisiteId: e.prerequisiteId })),
    mastery: mastery.map((m) => ({ conceptId: m.conceptId, score: m.score, status: m.status, evidenceCount: m.evidenceCount, updatedAt: m.updatedAt })),
  });
}