import { prisma } from "@/lib/db";
import { CaseStatus, type CaseStatus as CaseStatusT } from "./schemas";
import { canTransition } from "./case-state";
export { canTransition };

export async function createOrGetCase(params: {
  studentId: string;
  courseId: string;
  triggerType: string;
  supportScore: number | null;
  ruleVersion: string;
}): Promise<{ id: string; created: boolean }> {
  // Dedup: if an active (non-terminal) case exists, reuse it.
  const active = await prisma.academicSupportCase.findFirst({
    where: {
      studentId: params.studentId,
      courseId: params.courseId,
      status: { notIn: ["IMPROVED", "DISMISSED"] },
    },
    orderBy: { createdAt: "desc" },
  });
  if (active) return { id: active.id, created: false };

  const c = await prisma.academicSupportCase.create({
    data: {
      studentId: params.studentId,
      courseId: params.courseId,
      triggerType: params.triggerType,
      supportScore: params.supportScore,
      ruleVersion: params.ruleVersion,
      status: "DETECTED",
    },
  });
  await prisma.interventionEvent.create({
    data: { caseId: c.id, actorType: "SYSTEM", eventType: "CASE_CREATED", metadata: JSON.stringify({ triggerType: params.triggerType }) },
  });
  return { id: c.id, created: true };
}

export async function transitionCase(params: {
  caseId: string;
  expectedVersion: number;
  to: CaseStatusT;
  actorType: string;
  actorId?: string | null;
  requestId?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string; status?: string; version?: number }> {
  const c = await prisma.academicSupportCase.findUnique({ where: { id: params.caseId } });
  if (!c) return { ok: false, error: "Case not found." };
  if (c.version !== params.expectedVersion) return { ok: false, error: "Stale version." };
  if (!canTransition(c.status, params.to)) return { ok: false, error: `Illegal transition ${c.status} -> ${params.to}.` };
  const updated = await prisma.academicSupportCase.updateMany({
    where: { id: params.caseId, version: params.expectedVersion },
    data: { status: params.to, version: { increment: 1 } },
  });
  if (updated.count === 0) return { ok: false, error: "Concurrent modification." };
  await prisma.interventionEvent.create({
    data: {
      caseId: params.caseId,
      actorType: params.actorType,
      actorId: params.actorId ?? null,
      eventType: `STATUS_${params.to}`,
      requestId: params.requestId ?? null,
      metadata: JSON.stringify(params.metadata ?? {}),
    },
  });
  return { ok: true, status: params.to, version: c.version + 1 };
}