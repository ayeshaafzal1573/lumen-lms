import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";
import { approvePlan } from "@/lib/rescue/intervention-service";
import { transitionCase } from "@/lib/rescue/case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ expectedVersion: z.number().int().min(1) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const plan = await prisma.interventionPlan.findUnique({ where: { id } });
  if (!plan) return jsonResponse({ requestId, error: "not_found" }, 404);

  const c = await prisma.academicSupportCase.findUnique({ where: { id: plan.caseId } });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);

  // eligible approver: student owns case OR instructor of course
  let eligible = false;
  if (user.role === "STUDENT") eligible = c.studentId === user.id;
  if (user.role === "INSTRUCTOR") {
    const course = await prisma.course.findFirst({ where: { id: c.courseId, instructorId: user.id } });
    eligible = !!course;
  }
  if (user.role === "ADMIN") eligible = true;
  if (!eligible) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  const result = await approvePlan({ planId: id, expectedVersion: parsed.data.expectedVersion, approverId: user.id });
  if (!result.ok) {
    if (result.error === "Plan expired.") return jsonResponse({ requestId, error: "expired" }, 410);
    if (result.error === "Stale version.") return jsonResponse({ requestId, error: "stale" }, 409);
    return jsonResponse({ requestId, error: result.error }, 409);
  }

  // transition case to ACTIVE
  await transitionCase({ caseId: c.id, expectedVersion: c.version, to: "ACTIVE" as any, actorType: user.role, actorId: user.id, requestId });

  return jsonResponse({ requestId, status: result.status, planId: id });
}