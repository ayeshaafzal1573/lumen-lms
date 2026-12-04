import assert from "node:assert/strict";
import { test } from "node:test";
import { computeSupport } from "./support-score";
import { canTransition } from "./case-state";
import { validateGraph, computeMastery, prerequisiteGaps } from "./mastery";
import { improvement } from "./diagnostic-math";

test("support score: insufficient evidence with one signal", () => {
  const r = computeSupport({ attendance: { attended: 1, eligible: 2 }, asOf: "2026-01-01" });
  assert.equal(r.band, "INSUFFICIENT_EVIDENCE");
  assert.equal(r.score, null);
});

test("support score: zero denominators handled", () => {
  const r = computeSupport({ attendance: { attended: 0, eligible: 0 }, assessment: { earned: 0, possible: 0, count: 0 }, asOf: "x" });
  assert.equal(r.band, "INSUFFICIENT_EVIDENCE");
});

test("support score: support suggested for low attendance+assessment", () => {
  const r = computeSupport({ attendance: { attended: 4, eligible: 12 }, assessment: { earned: 20, possible: 50, count: 2 }, overdue: { count: 3 }, asOf: "x" });
  assert.equal(r.band, "SUPPORT_SUGGESTED");
  assert.ok((r.score ?? 0) >= 0.5);
});

test("support score: excused-only not counted (eligible 0) -> insufficient", () => {
  const r = computeSupport({ attendance: { attended: 5, eligible: 0 }, overdue: { count: 2 }, asOf: "x" });
  assert.equal(r.band, "INSUFFICIENT_EVIDENCE");
});

test("support score: deterministic", () => {
  const a = computeSupport({ attendance: { attended: 4, eligible: 12 }, overdue: { count: 3 }, asOf: "x" });
  const b = computeSupport({ attendance: { attended: 4, eligible: 12 }, overdue: { count: 3 }, asOf: "x" });
  assert.deepEqual(a, b);
});

test("case transitions: allowed", () => {
  assert.equal(canTransition("DETECTED", "DIAGNOSTIC_READY"), true);
  assert.equal(canTransition("PLAN_PROPOSED", "ACTIVE"), true);
  assert.equal(canTransition("ACTIVE", "REASSESSMENT_DUE"), true);
});

test("case transitions: illegal rejected", () => {
  assert.equal(canTransition("DETECTED", "ACTIVE"), false);
  assert.equal(canTransition("IMPROVED", "PLAN_PROPOSED"), false);
  assert.equal(canTransition("DISMISSED", "ACTIVE"), false);
});

test("graph: cycle rejected", () => {
  const nodes = [{ id: "a", title: "A", courseId: "c1" }, { id: "b", title: "B", courseId: "c1" }];
  const edges = [{ conceptId: "a", prerequisiteId: "b" }, { conceptId: "b", prerequisiteId: "a" }];
  const r = validateGraph(nodes, edges);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes("cycle")));
});

test("graph: self edge rejected", () => {
  const nodes = [{ id: "a", title: "A", courseId: "c1" }];
  const edges = [{ conceptId: "a", prerequisiteId: "a" }];
  const r = validateGraph(nodes, edges);
  assert.equal(r.ok, false);
});

test("graph: cross-course rejected", () => {
  const nodes = [{ id: "a", title: "A", courseId: "c1" }, { id: "b", title: "B", courseId: "c2" }];
  const edges = [{ conceptId: "a", prerequisiteId: "b" }];
  const r = validateGraph(nodes, edges);
  assert.equal(r.ok, false);
});

test("mastery: no evidence -> UNKNOWN", () => {
  const r = computeMastery({ correct: 0, total: 0, evidenceCount: 0 });
  assert.equal(r.status, "UNKNOWN");
  assert.equal(r.score, null);
});

test("mastery: mastered with enough evidence", () => {
  const r = computeMastery({ correct: 4, total: 5, evidenceCount: 5 });
  assert.equal(r.status, "MASTERED");
});

test("prerequisite gaps", () => {
  const nodes = [{ id: "a", title: "A", courseId: "c1" }, { id: "b", title: "B", courseId: "c1" }];
  const edges = [{ conceptId: "b", prerequisiteId: "a" }];
  const mastery = new Map([["a", { score: 0.4, status: "EMERGING" }], ["b", { score: 0.3, status: "EMERGING" }]]);
  const gaps = prerequisiteGaps({ concepts: nodes, edges, mastery });
  assert.ok(gaps.some((g) => g.conceptId === "b"));
});

test("improvement: insufficient comparable items", () => {
  const r = improvement(50, 80, 3);
  assert.equal(r.sufficientEvidence, false);
  assert.equal(r.improved, false);
});

test("improvement: improved when delta >=10 with enough items", () => {
  const r = improvement(50, 80, 5);
  assert.equal(r.sufficientEvidence, true);
  assert.equal(r.improved, true);
  assert.equal(r.delta, 30);
});