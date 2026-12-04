export function improvement(baselinePercent: number | null, followupPercent: number | null, comparableItems: number): {
  baselinePct: number | null;
  followupPct: number | null;
  delta: number | null;
  sufficientEvidence: boolean;
  improved: boolean;
} {
  const sufficient = comparableItems >= 5;
  if (baselinePercent === null || followupPercent === null || !sufficient) {
    return { baselinePct: baselinePercent, followupPct: followupPercent, delta: null, sufficientEvidence: false, improved: false };
  }
  const delta = followupPercent - baselinePercent;
  return { baselinePct: baselinePercent, followupPct: followupPercent, delta, sufficientEvidence: true, improved: delta >= 10 };
}