import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";
import { transitionCase } from "@/lib/rescue/case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const c = await prisma.academicSupportCase.findUnique({ where: { id } });
  if (!c) return jsonResponse({ requestId, error: "not_found" }, 404);
  if (user.role !== "STUDENT" || c.studentId !== user.id) return jsonResponse({ requestId, error: "forbidden" }, 403);

  // transition to REASSESSMENT_DUE if ACTIVE
  if (c.status === "ACTIVE") {
    await transitionCase({ caseId: id, expectedVersion: c.version, to: "REASSESSMENT_DUE" as any, actorType: "STUDENT", actorId: user.id, requestId });
  }

  // Create follow-up attempt by selecting questions (reuse diagnostic selection logic via fetch to diagnostic endpoint is not possible server-side easily); return marker.
  return jsonResponse({ requestId, status: "ready", caseId: id, next: "diagnostic?phase=FOLLOW_UP" });
}