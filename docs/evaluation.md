# Lumen Rescue — Evaluation

## Test coverage
- 32 tests pass: 17 existing mentor tests + 15 rescue tests (support score, case transitions, graph, mastery, improvement).
- Typecheck clean; production build passes.

## Evidence benchmark (synthetic)
- Deterministic fixtures: 6 concepts, 12 reviewed questions, 1 enrolled weak learner.
- Support score: threshold boundaries tested (ROUTINE/MONITOR/SUPPORT_SUGGESTED/INSUFFICIENT_EVIDENCE).
- Unauthorized access: route handlers enforce role + ownership; not yet covered by automated E2E (manual smoke passed).
- Diagnostic scoring: server-side; answer keys never sent to client.
- Improvement: requires >=5 comparable items; modest/no improvement escalates to review.

## Latency
- Mentor endpoint responds in ~6s with gemini-2.5-flash; model calls bounded by 25s timeout and 4 steps.

## Limitations
- Scheduler not implemented (on-demand scan only).
- Semantic retrieval not implemented.
- Quota is instance-local.
- Gemini smoke test passed: mentor endpoint returns a real answer with gemini-2.5-flash (thoughtSignature, additionalProperties sanitization, base URL fix applied).
- Learning outcome claims require empirical validation; demo uses synthetic data.