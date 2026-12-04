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

  if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: courseId, instructorId: user.id } });
    if (!course) return jsonResponse({ requestId, error: "forbidden" }, 403);
  } else if (user.role !== "ADMIN") {
    return jsonResponse({ requestId, error: "forbidden" }, 403);
  }

  const cases = await prisma.academicSupportCase.findMany({ where: { courseId } });
  const byStatus: Record<string, number> = {};
  for (const c of cases) byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;

  const concepts = await prisma.learningConcept.findMany({ where: { courseId } });
  const mastery = await prisma.studentConceptMastery.findMany({ where: { conceptId: { in: concepts.map((c) => c.id) } } });
  const heatmap = concepts.map((con) => {
    const rows = mastery.filter((m) => m.conceptId === con.id);
    return {
      conceptId: con.id,
      title: con.title,
      mastered: rows.filter((r) => r.status === "MASTERED").length,
      developing: rows.filter((r) => r.status === "DEVELOPING").length,
      emerging: rows.filter((r) => r.status === "EMERGING").length,
      unknown: rows.filter((r) => r.status === "UNKNOWN").length,
    };
  });

  return jsonResponse({ requestId, caseCounts: byStatus, totalCases: cases.length, heatmap });
}