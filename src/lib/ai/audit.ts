/*
 * Audit trail for AI activity. Deliberately stores no prompts, answers or student content:
 * just who, when, which tool, and whether it worked.
 */
import { prisma } from "@/lib/db";

export type AiAuditType = "mentor.request" | "tool.call" | "plan.saved" | "plan.denied" | "plan.confirm";

export type AiAuditInput = {
  userId: string;
  requestId: string;
  type: AiAuditType;
  tool?: string;
  ok: boolean;
  detail?: string;
};

/** Never throws: audit trouble must not take down a student's request. */
export async function logAiEvent(input: AiAuditInput): Promise<void> {
  try {
    await prisma.aiAuditEvent.create({
      data: {
        userId: input.userId,
        requestId: input.requestId,
        type: input.type,
        tool: input.tool ?? null,
        ok: input.ok,
        detail: (input.detail ?? "").slice(0, 200),
      },
    });
  } catch (error) {
    console.error("AiAuditEvent write failed", error instanceof Error ? error.message : "unknown error");
  }
}
