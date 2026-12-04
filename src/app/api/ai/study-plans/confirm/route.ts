import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { confirmPlanProposal } from "@/lib/ai/plans";
import { logAiEvent } from "@/lib/ai/audit";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * POST /api/ai/study-plans/confirm
 *
 * The only way a proposed plan becomes a saved one. The proposal id is not a capability on its
 * own: ownership, status, expiry and current course access are all rechecked here.
 */
const bodySchema = z.strictObject({ proposal_id: z.string().min(1).max(64) });

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();

  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (user.role !== "STUDENT") return jsonResponse({ requestId, error: "forbidden" }, 403);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  try {
    const result = await confirmPlanProposal({ userId: user.id, proposalId: parsed.data.proposal_id });

    await logAiEvent({
      userId: user.id,
      requestId,
      type: "plan.confirm",
      ok: result.decision === "saved" || result.decision === "already_saved",
      detail: result.decision,
    });

    if (result.decision === "saved" || result.decision === "already_saved") {
      return jsonResponse({ requestId, status: result.decision, plan: result.plan });
    }
    if (result.decision === "not_found") return jsonResponse({ requestId, error: "not_found" }, 404);
    if (result.decision === "expired") return jsonResponse({ requestId, error: "expired" }, 410);
    return jsonResponse({ requestId, error: "forbidden" }, 403);
  } catch (error) {
    console.error("ai plan confirm failed", error instanceof Error ? error.name : "unknown");
    return jsonResponse({ requestId, error: "unexpected" }, 500);
  }
}
