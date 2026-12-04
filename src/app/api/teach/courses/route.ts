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
  if (user.role !== "INSTRUCTOR" && user.role !== "ADMIN") return jsonResponse({ requestId, error: "forbidden" }, 403);

  const where = user.role === "ADMIN" ? {} : { instructorId: user.id };
  const courses = await prisma.course.findMany({ where, select: { id: true, title: true }, orderBy: { title: "asc" } });
  return jsonResponse({ requestId, courses });
}