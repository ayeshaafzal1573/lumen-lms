import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { scanCourse } from "@/lib/rescue/scan-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ course_id: z.string().min(1).max(64), idempotency_key: z.string().min(1).max(128).optional() });

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  if (user.role !== "INSTRUCTOR" && user.role !== "ADMIN") return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  // ownership check for instructor
  if (user.role === "INSTRUCTOR") {
    const c = await (await import("@/lib/db")).prisma.course.findFirst({ where: { id: parsed.data.course_id, instructorId: user.id } });
    if (!c) return jsonResponse({ requestId, error: "forbidden" }, 403);
  }

  try {
    const result = await scanCourse({ courseId: parsed.data.course_id, actorId: user.id, idempotencyKey: parsed.data.idempotency_key });
    return jsonResponse({ requestId, ...result });
  } catch (e) {
    return jsonResponse({ requestId, error: "unexpected" }, 500);
  }
}