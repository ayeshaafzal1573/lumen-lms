import { z } from "zod";

export const SupportBand = z.enum(["ROUTINE", "MONITOR", "SUPPORT_SUGGESTED", "INSUFFICIENT_EVIDENCE"]);
export type SupportBand = z.infer<typeof SupportBand>;

export const CaseStatus = z.enum([
  "DETECTED",
  "DIAGNOSTIC_READY",
  "PLAN_PROPOSED",
  "ACTIVE",
  "REASSESSMENT_DUE",
  "IMPROVED",
  "NEEDS_REVIEW",
  "DISMISSED",
]);
export type CaseStatus = z.infer<typeof CaseStatus>;

export const SupportEvidenceInput = z.object({
  attendance: z.object({ attended: z.number().int().min(0), eligible: z.number().int().min(0) }).optional(),
  assessment: z.object({ earned: z.number().min(0), possible: z.number().min(0), count: z.number().int().min(0) }).optional(),
  overdue: z.object({ count: z.number().int().min(0) }).optional(),
  asOf: z.string(),
});
export type SupportEvidenceInput = z.infer<typeof SupportEvidenceInput>;

export const SupportResultSchema = z.object({
  score: z.number().nullable(),
  band: SupportBand,
  observedSignals: z.array(z.string()),
  reasons: z.array(z.string()),
  ruleVersion: z.string(),
  coverage: z.number(),
});
export type SupportResult = z.infer<typeof SupportResultSchema>;

export const CaseTransitionSchema = z.object({
  caseId: z.string().min(1),
  expectedVersion: z.number().int().min(1),
  action: z.enum(["review", "propose", "approve", "reassess", "dismiss", "request_revision"]),
  actorId: z.string().min(1),
  actorType: z.enum(["STUDENT", "INSTRUCTOR", "ADMIN", "SYSTEM"]),
});

export const DiagnosticPhase = z.enum(["BASELINE", "FOLLOW_UP", "PRACTICE"]);
export type DiagnosticPhase = z.infer<typeof DiagnosticPhase>;

export const ConceptStatus = z.enum(["UNKNOWN", "EMERGING", "DEVELOPING", "MASTERED"]);
export type ConceptStatus = z.infer<typeof ConceptStatus>;

export const MasteryThresholds = { emerging: 0.5, developing: 0.8, minEvidence: 3 };