# Lumen AI — Hackathon Audit

> Baseline audit for the hackathon "Lumen Rescue" upgrade. Inspected 2026-12-04.

## 1. Repository baseline

| Area | Finding |
|---|---|
| Framework | Next.js 16.4 App Router, React 19, TypeScript 5.9 |
| Styling | Tailwind CSS 4, token pastel system, EN + Urdu RTL |
| Data | Prisma 7 + libSQL (local `dev.db`, prod Turso) |
| Auth | Email/password bcrypt, DB sessions (httpOnly cookie, 14d TTL) |
| Authorization | `getCurrentUser` / `requireUser` / `requireUserPage`; per-course `getCourseAccess` |
| API | Route handlers under `src/app/api/ai/*`; mutations mostly server actions |
| Tests | `node:test` + `tsx`, 17 tests in `src/lib/ai/*.test.ts` |
| Deploy | Google Cloud Run `asia-south1`, `Dockerfile`, `scripts/deploy-cloud-run.sh` |

## 2. Existing AI layer (baseline)

- Provider-agnostic OpenAI-compatible fetch client (`src/lib/ai/provider.ts`), `ChatModel` interface.
- Role tool sets STUDENT/INSTRUCTOR/ADMIN/PARENT (`src/lib/ai/tools.ts`).
- Student + staff data adapters (`lms-data.ts`, `staff-data.ts`).
- Bounded loop in `mentor.ts` (max steps 4, 800 tokens, 25s timeout, 429/503 retry).
- Study plans persisted PROPOSED, activated only on confirm (`plans.ts`, `proposal-rules.ts`).
- AI audit events (`audit.ts`), in-memory rate limit (`rate-limit.ts`).
- 17 tests pass; typecheck clean; build passes.

## 3. Schema assessment (assessment granularity)

- `QuizAttempt` stores `percent`, `correct`, `total`, `answers` JSON (questionId -> optionId). Question-level evidence EXISTS but no concept/topic tags on `Question`.
- `Submission` has `score`, `gradedAt` (nullable) — ungraded distinguishable from zero.
- `Attendance`: `ClassSession` + `Attendance` with status (PRESENT/LATE/ABSENT/EXCUSED). Excused exists.
- `LessonProgress`: binary completion per lesson; `lastSeenAt` not tracked per lesson (only `User.lastSeenAt`).
- No tenant model; single institution assumed.
- No concept/mastery/diagnostic/case tables yet — to be added additively.

## 4. Gaps vs hackathon spec

1. No Gemini adapter (only OpenAI-compatible).
2. No attendance/assessment tools exposed to agent.
3. No rescue case lifecycle, support score, diagnostic, mastery graph.
4. No rescue API routes or UI.
5. In-memory quota (instance-local).
6. Keyword retrieval only.
7. No scheduler.

## 5. Decisions

- Keep Next.js/Prisma/Turso stack; additive schema only.
- Add Gemini via a provider switch in config + adapter implementing `ChatModel`.
- Rescue domain under `src/lib/rescue/`.
- Use constrained strings + Zod (SQLite has no enums beyond Prisma enums; new models use String status with service validation).
- Synthetic demo data only; never touch production.
- Preserve existing 17 tests; add new tests alongside.

## 6. Baseline verification

- `npm test`: 17/17 pass.
- `npm run typecheck`: clean.
- `npm run build`: not rerun this round (last known pass).