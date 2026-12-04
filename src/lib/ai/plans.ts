/*
 * Persistence for study plans and the AI audit trail.
 *
 * A plan exists twice in its life: first as a PROPOSED row with an expiry (the "proposal id"
 * the UI shows), then as SAVED once the student confirms. Confirmation is idempotent and can
 * never create a second row, which is what makes a double-click or a replay harmless.
 */
import { prisma } from "@/lib/db";
import { decideConfirmation, PLAN_PROPOSAL_TTL_MS, type ConfirmationDecision, type ProposalState } from "./proposal-rules";

export { PLAN_PROPOSAL_TTL_MS, decideConfirmation };
export type { ConfirmationDecision, ProposalState };

export type PlanTaskInput = { title: string; detail: string; minutes: number };

export type SavedPlan = {
  id: string;
  title: string;
  summary: string;
  courseId: string | null;
  savedAt: Date | null;
  tasks: { id: string; title: string; detail: string; minutes: number }[];
};

const planSelect = {
  id: true,
  userId: true,
  courseId: true,
  title: true,
  summary: true,
  status: true,
  expiresAt: true,
  savedAt: true,
  tasks: { orderBy: { position: "asc" as const }, select: { id: true, title: true, detail: true, minutes: true } },
};

function toSavedPlan(row: {
  id: string;
  courseId: string | null;
  title: string;
  summary: string;
  savedAt: Date | null;
  tasks: { id: string; title: string; detail: string; minutes: number }[];
}): SavedPlan {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    courseId: row.courseId,
    savedAt: row.savedAt,
    tasks: row.tasks,
  };
}

/** Stores a proposal the student can confirm later. Nothing here is visible as an official record. */
export async function createPlanProposal(input: {
  userId: string;
  courseId?: string | null;
  title: string;
  summary: string;
  tasks: PlanTaskInput[];
  now?: Date;
}): Promise<string> {
  const now = input.now ?? new Date();
  const plan = await prisma.studyPlan.create({
    data: {
      userId: input.userId,
      courseId: input.courseId ?? null,
      title: input.title.slice(0, 120),
      summary: input.summary.slice(0, 400),
      status: "PROPOSED",
      expiresAt: new Date(now.getTime() + PLAN_PROPOSAL_TTL_MS),
      tasks: {
        create: input.tasks.slice(0, 6).map((task, index) => ({
          title: task.title.slice(0, 120),
          detail: task.detail.slice(0, 300),
          minutes: task.minutes,
          position: index,
        })),
      },
    },
    select: { id: true },
  });
  return plan.id;
}

export type ConfirmResult =
  | { decision: "saved"; plan: SavedPlan }
  | { decision: "already_saved"; plan: SavedPlan }
  | { decision: "expired" }
  | { decision: "not_found" }
  | { decision: "forbidden" };

/**
 * Confirms a proposal. Order matters: ownership, then status/expiry, then a fresh access
 * check (the student may have unenrolled since the plan was drafted), then the write.
 */
export async function confirmPlanProposal(input: {
  userId: string;
  proposalId: string;
  now?: Date;
}): Promise<ConfirmResult> {
  const now = input.now ?? new Date();
  const plan = await prisma.studyPlan.findUnique({ where: { id: input.proposalId }, select: planSelect });
  const decision = decideConfirmation(plan, input.userId, now);

  if (decision === "not_found") return { decision: "not_found" };

  if (decision === "expired") {
    await prisma.studyPlan.updateMany({
      where: { id: input.proposalId, userId: input.userId, status: "PROPOSED" },
      data: { status: "EXPIRED" },
    });
    return { decision: "expired" };
  }

  if (decision === "already_saved") return { decision, plan: toSavedPlan(plan!) };

  if (plan!.courseId) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: input.userId, courseId: plan!.courseId } },
      select: { id: true },
    });
    if (!enrollment) return { decision: "forbidden" };
  }

  // Conditional update: a replayed or concurrent request updates zero rows.
  const updated = await prisma.studyPlan.updateMany({
    where: { id: input.proposalId, userId: input.userId, status: "PROPOSED" },
    data: { status: "SAVED", savedAt: now },
  });

  const current = await prisma.studyPlan.findUnique({ where: { id: input.proposalId }, select: planSelect });
  if (!current) return { decision: "not_found" };

  if (updated.count === 0) {
    const after = decideConfirmation(current, input.userId, now);
    if (after === "already_saved") return { decision: "already_saved", plan: toSavedPlan(current) };
    if (after === "not_found") return { decision: "not_found" };
    return { decision: "expired" };
  }

  return { decision: "saved", plan: toSavedPlan(current) };
}
