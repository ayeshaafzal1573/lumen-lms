/*
 * Plan confirmation rules, kept free of Prisma so they can be unit tested directly.
 * The model can create a PROPOSED plan; only these rules can turn it into a SAVED one.
 */
export type ProposalState = {
  id: string;
  userId: string;
  status: string;
  expiresAt: Date;
  courseId: string | null;
};

export type ConfirmationDecision = "saved" | "already_saved" | "expired" | "not_found";

export const PLAN_PROPOSAL_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function decideConfirmation(plan: ProposalState | null, userId: string, now: Date): ConfirmationDecision {
  // Same answer for "does not exist" and "belongs to someone else": no existence leak.
  if (!plan || plan.userId !== userId) return "not_found";
  if (plan.status === "SAVED") return "already_saved";
  if (plan.status !== "PROPOSED") return "expired";
  if (plan.expiresAt.getTime() <= now.getTime()) return "expired";
  return "saved";
}
