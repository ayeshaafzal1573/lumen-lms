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

  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id },
    select: { course: { select: { id: true, title: true } } },
    orderBy: { enrolledAt: "desc" },
  });
  return jsonResponse({ requestId, courses: enrollments.map((e) => e.course) });
}