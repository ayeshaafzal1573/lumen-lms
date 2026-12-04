/*
 * Confirmation rules: ownership, expiry and replay. These are the rules that decide whether an
 * approved plan may be written, independent of any HTTP or database plumbing.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { decideConfirmation, type ProposalState } from "./proposal-rules";

const NOW = new Date("2026-12-04T10:00:00.000Z");

function proposal(overrides: Partial<ProposalState> = {}): ProposalState {
  return {
    id: "plan-1",
    userId: "student-1",
    status: "PROPOSED",
    expiresAt: new Date(NOW.getTime() + 10 * 60 * 1000),
    courseId: null,
    ...overrides,
  };
}

test("a fresh proposal owned by the student can be saved", () => {
  assert.equal(decideConfirmation(proposal(), "student-1", NOW), "saved");
});

test("confirming twice is idempotent", () => {
  assert.equal(decideConfirmation(proposal({ status: "SAVED" }), "student-1", NOW), "already_saved");
});

test("an expired proposal cannot be saved", () => {
  assert.equal(decideConfirmation(proposal({ expiresAt: new Date(NOW.getTime() - 1) }), "student-1", NOW), "expired");
});

test("an already expired record reports expiry", () => {
  assert.equal(decideConfirmation(proposal({ status: "EXPIRED" }), "student-1", NOW), "expired");
});

test("another student's proposal is indistinguishable from a missing one", () => {
  assert.equal(decideConfirmation(proposal({ userId: "student-2" }), "student-1", NOW), "not_found");
  assert.equal(decideConfirmation(null, "student-1", NOW), "not_found");
});
