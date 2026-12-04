export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  DETECTED: ["DIAGNOSTIC_READY", "DISMISSED"],
  DIAGNOSTIC_READY: ["PLAN_PROPOSED", "DISMISSED"],
  PLAN_PROPOSED: ["ACTIVE", "DISMISSED"],
  ACTIVE: ["REASSESSMENT_DUE", "NEEDS_REVIEW"],
  REASSESSMENT_DUE: ["IMPROVED", "PLAN_PROPOSED", "NEEDS_REVIEW"],
  NEEDS_REVIEW: ["PLAN_PROPOSED", "DISMISSED"],
  IMPROVED: [],
  DISMISSED: [],
};

export function canTransition(from: string, to: string): boolean {
  return (ALLOWED_TRANSITIONS[from] ?? []).includes(to);
}