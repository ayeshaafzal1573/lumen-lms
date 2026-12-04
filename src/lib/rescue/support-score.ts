import type { SupportEvidenceInput, SupportResult } from "./schemas";

export const RULE_VERSION = "support-v1";

const WEIGHTS = { attendance: 0.3, assessment: 0.4, overdue: 0.3 };

/**
 * Deterministic support heuristic. Returns null score when fewer than 2 independent
 * observed signals are available (INSUFFICIENT_EVIDENCE). Never a prediction.
 */
export function computeSupport(evidence: SupportEvidenceInput): SupportResult {
  const observed: string[] = [];
  const reasons: string[] = [];
  const signals: { key: keyof typeof WEIGHTS; value: number }[] = [];

  // Attendance
  if (evidence.attendance) {
    const { attended, eligible } = evidence.attendance;
    if (eligible > 0) {
      const rate = attended / eligible;
      const deficit = Math.max(0, 1 - rate);
      signals.push({ key: "attendance", value: deficit });
      observed.push("attendance");
      reasons.push(`Attendance ${attended}/${eligible} (${Math.round(rate * 100)}%).`);
    }
  }

  // Assessment
  if (evidence.assessment) {
    const { earned, possible, count } = evidence.assessment;
    if (possible > 0 && count > 0) {
      const rate = earned / possible;
      const deficit = Math.max(0, 1 - rate);
      signals.push({ key: "assessment", value: deficit });
      observed.push("assessment");
      reasons.push(`Assessment ${Math.round(rate * 100)}% across ${count} graded item(s).`);
    }
  }

  // Overdue
  if (evidence.overdue) {
    const frac = Math.min(evidence.overdue.count / 5, 1);
    signals.push({ key: "overdue", value: frac });
    observed.push("overdue");
    reasons.push(`${evidence.overdue.count} overdue required item(s).`);
  }

  const coverage = observed.length / 3;

  if (observed.length < 2) {
    return { score: null, band: "INSUFFICIENT_EVIDENCE", observedSignals: observed, reasons, ruleVersion: RULE_VERSION, coverage };
  }

  // Renormalize weights over observed signals.
  let wSum = 0;
  for (const s of signals) wSum += WEIGHTS[s.key];
  let score = 0;
  for (const s of signals) score += (WEIGHTS[s.key] / wSum) * s.value;
  score = Math.max(0, Math.min(1, score));

  let band: "ROUTINE" | "MONITOR" | "SUPPORT_SUGGESTED" = "ROUTINE";
  if (score >= 0.5) band = "SUPPORT_SUGGESTED";
  else if (score >= 0.3) band = "MONITOR";

  return { score: Math.round(score * 100) / 100, band, observedSignals: observed, reasons, ruleVersion: RULE_VERSION, coverage };
}