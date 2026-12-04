import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";
import { transitionCase } from "@/lib/rescue/case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ action: z.enum(["dismiss", "request_revision", "mark_improved"]), expectedVersion: z.number().int().min(1) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const c = await prisma.academicSupportCase.findUnique({ where: { id } });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);

  let allowed = user.role === "ADMIN";
  if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: c.courseId, instructorId: user.id } });
    allowed = !!course;
  }
  if (user.role === "STUDENT") allowed = c.studentId === user.id;
  if (!allowed) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  let to: string;
  if (parsed.data.action === "dismiss") to = "DISMISSED";
  else if (parsed.data.action === "mark_improved") to = "IMPROVED";
  else to = "PLAN_PROPOSED";

  // Student can decline own plan -> dismiss or request revision? Allow dismiss for student.
  const result = await transitionCase({ caseId: id, expectedVersion: parsed.data.expectedVersion, to: to as any, actorType: user.role, actorId: user.id, requestId });
  if (!result.ok) return jsonResponse({ requestId, error: result.error }, 409);
  return jsonResponse({ requestId, status: result.status });
}