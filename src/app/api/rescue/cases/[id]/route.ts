import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const c = await prisma.academicSupportCase.findUnique({
    where: { id },
    include: { evidence: { orderBy: { asOf: "desc" } }, course: true, plans: { include: { tasks: true } } },
  });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);

  // authorization
  let allowed = false;
  if (user.role === "ADMIN") allowed = true;
  else if (user.role === "STUDENT") allowed = c.studentId === user.id;
  else if (user.role === "PARENT") {
    const link = await prisma.parentLink.findUnique({ where: { parentId_studentId: { parentId: user.id, studentId: c.studentId } } });
    allowed = !!link;
  } else if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: c.courseId, instructorId: user.id } });
    allowed = !!course;
  }
  if (!allowed) return jsonResponse({ requestId, error: "forbidden" }, 403);

  return jsonResponse({ requestId, case: c });
}