import { MasteryThresholds } from "./schemas";

export type ConceptNode = { id: string; title: string; courseId: string; lessonId?: string | null };
export type Edge = { conceptId: string; prerequisiteId: string };

export function validateGraph(nodes: ConceptNode[], edges: Edge[]): { ok: boolean; errors: string[] } {
  const ids = new Set(nodes.map((n) => n.id));
  const errors: string[] = [];
  const courseOf = new Map(nodes.map((n) => [n.id, n.courseId]));
  for (const e of edges) {
    if (e.conceptId === e.prerequisiteId) errors.push(`self-edge on ${e.conceptId}`);
    if (!ids.has(e.conceptId)) errors.push(`unknown concept ${e.conceptId}`);
    if (!ids.has(e.prerequisiteId)) errors.push(`unknown prerequisite ${e.prerequisiteId}`);
    if (courseOf.get(e.conceptId) !== courseOf.get(e.prerequisiteId)) errors.push(`cross-course edge ${e.conceptId}->${e.prerequisiteId}`);
  }
  // cycle detection
  const adj = new Map<string, string[]>();
  for (const id of ids) adj.set(id, []);
  for (const e of edges) adj.get(e.conceptId)?.push(e.prerequisiteId);
  const color = new Map<string, number>(); // 0 unvisited,1 visiting,2 done
  for (const id of ids) color.set(id, 0);
  function dfs(u: string): boolean {
    color.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      if (color.get(v) === 1) return true;
      if (color.get(v) === 0 && dfs(v)) return true;
    }
    color.set(u, 2);
    return false;
  }
  for (const id of ids) if (color.get(id) === 0 && dfs(id)) { errors.push("cycle detected"); break; }
  return { ok: errors.length === 0, errors };
}

export function computeMastery(params: {
  correct: number;
  total: number;
  evidenceCount: number;
}): { score: number | null; status: "UNKNOWN" | "EMERGING" | "DEVELOPING" | "MASTERED" } {
  if (params.evidenceCount < MasteryThresholds.minEvidence || params.total <= 0) {
    return { score: null, status: "UNKNOWN" };
  }
  const score = params.correct / params.total;
  let status: "EMERGING" | "DEVELOPING" | "MASTERED" = "EMERGING";
  if (score >= MasteryThresholds.developing) status = score >= 0.8 && params.evidenceCount >= MasteryThresholds.minEvidence ? "MASTERED" : "DEVELOPING";
  else if (score >= MasteryThresholds.emerging) status = "DEVELOPING";
  // fix thresholds: emerging 0.5, developing 0.8
  if (score < 0.5) status = "EMERGING";
  else if (score < 0.8) status = "DEVELOPING";
  else status = "MASTERED";
  return { score: Math.round(score * 100) / 100, status };
}

export function prerequisiteGaps(params: {
  concepts: ConceptNode[];
  edges: Edge[];
  mastery: Map<string, { score: number | null; status: string }>;
}): { conceptId: string; missingPrereqs: string[] }[] {
  const prereqsOf = new Map<string, string[]>();
  for (const c of params.concepts) prereqsOf.set(c.id, []);
  for (const e of params.edges) prereqsOf.get(e.conceptId)?.push(e.prerequisiteId);

  const result: { conceptId: string; missingPrereqs: string[] }[] = [];
  for (const c of params.concepts) {
    const m = params.mastery.get(c.id);
    const isWeak = m?.status === "EMERGING" || m?.status === "UNKNOWN";
    if (!isWeak) continue;
    const missing = (prereqsOf.get(c.id) ?? []).filter((p) => {
      const pm = params.mastery.get(p);
      return pm?.status !== "MASTERED";
    });
    if (missing.length > 0) result.push({ conceptId: c.id, missingPrereqs: missing });
  }
  return result;
}