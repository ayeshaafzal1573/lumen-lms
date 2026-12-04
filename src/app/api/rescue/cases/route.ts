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
  const courseId = url.searchParams.get("courseId") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;

  let where: any = {};
  if (user.role === "STUDENT") where.studentId = user.id;
  else if (user.role === "PARENT") {
    const links = await prisma.parentLink.findMany({ where: { parentId: user.id }, select: { studentId: true } });
    where.studentId = { in: links.map((l) => l.studentId) };
  } else if (user.role === "INSTRUCTOR") {
    const courses = await prisma.course.findMany({ where: { instructorId: user.id }, select: { id: true } });
    where.courseId = { in: courses.map((c) => c.id) };
  }
  if (courseId) where.courseId = courseId;
  if (status) where.status = status;

  const cases = await prisma.academicSupportCase.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { evidence: { orderBy: { asOf: "desc" }, take: 1 }, course: { select: { title: true } } },
  });

  return jsonResponse({ requestId, cases });
}