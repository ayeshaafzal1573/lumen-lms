# Lumen AI — Phase 0 audit and Student Mentor MVP

> Evidence-based audit of the repository at `lumen-lms`, followed by the smallest mentor MVP that
> the existing stack supports. Written before the code in `src/lib/ai/` and `src/app/(app)/mentor`
> was added; the "Changes" sections describe what this branch contains.

## 1. What the repository actually is

| Area | Finding |
|---|---|
| Framework | Next.js 16.4 App Router (Server Components + Server Actions), React 19, TypeScript 5.9 |
| Styling | Tailwind CSS 4 with a token-based pastel design system (`src/app/globals.css`), light/dark, English + Urdu RTL |
| Data | Prisma 7 with the libSQL driver adapter. `prisma/schema.prisma` is SQLite; production is hosted Turso, local development uses `dev.db` |
| Auth | Email + password (bcrypt), database-backed sessions: random 32-byte token, SHA-256 hash stored in `Session.tokenHash`, httpOnly `lms_session` cookie, 14-day TTL (`src/lib/auth/session.ts`) |
| Authorization | `getCurrentUser` / `requireUserPage` / `requireUser` for role gates (`src/lib/auth/user.ts`); per-course checks in `getCourseAccess`, `requireCourseMember`, `requireCourseManager` (`src/lib/courses.ts`); `src/proxy.ts` only does a cookie-presence redirect |
| API surface | Almost none. All mutations are server actions in `src/actions/{auth,learn,teach,admin}.ts`. The only route handler is the gradebook CSV export |
| Tests | No test runner, no test files |
| Deploy | Vercel (`.env` `DATABASE_URL` is `libsql://…`); build runs `prisma generate && next build` |

**Consequence:** there are no "existing LMS endpoints" to call from an agent. The correct tool
boundary is the Prisma layer with the *session* identity — which is also the safest boundary,
because the enrollment filters that protect the UI protect the tools too.

## 2. Existing features mapped to data

Present and usable as mentor evidence:

- **Progress** — `Enrollment`, `Module` → `Lesson` → `LessonProgress` (binary completion per lesson).
- **Assessment** — `Assignment`/`Submission` (points, score, feedback) and `Quiz`/`Question`/`Option`/`QuizAttempt` (percent, answers JSON of `questionId → optionId`).
- **Deadlines** — `Assignment.dueAt`, `Quiz.dueAt`; submission/attempt rows are the "done" signal.
- **Course material** — `Lesson.content` (markdown) and `title`; `Announcement`, `Thread`/`Post` for communication.
- **Attendance / timetable** — `ClassSession`/`Attendance`, `ScheduleSlot`.
- **Guardians** — `ParentLink`.
- **Notifications** — `Notification` (in-app only).

## 3. Gaps that constrain the agent (documented, not invented around)

1. **No topic-level mastery.** Questions have no topic/skill tag, so "weak topics" cannot be
   computed from a syllabus map. The mentor derives evidence from *named* graded items
   (quiz/assignment titles plus low scores) and from lessons not started. The prompt requires it
   to say so when evidence is thin.
2. **No retrieval index.** SQLite/libSQL with no `pgvector`, no embeddings, no vector store. MVP
   retrieval is a keyword `contains` search over lesson title/content, restricted by enrollment.
   Adequate for "find the joins lesson"; not semantic search.
3. **No Python 3.11/3.12 on this machine** (`python3` is 3.9.6) and no Python host in the Vercel
   deployment. A FastAPI service would be a second deploy target, a second authorization surface,
   and a shared-secret internal API — three new failure modes for a read-only mentor.
4. **The configured database is remote (`libsql://…`).** Prisma CLI `db push` cannot target that
   scheme (it is why `scripts/apply-schema.mjs` exists). Applying the additive tables there is a
   remote schema change and needs your approval.
5. **No test runner.** Adding Vitest/Jest would be a new dependency for one feature; `node:test`
   via the existing `tsx` dev dependency covers the required tests.

## 4. Decision: build the mentor inside the existing app

The brief asked for a Python service "where compatible with the repository and hosting
constraints". Given items 3–4, the smallest compatible change is the one that reuses the existing
session auth, Prisma schema and design system:

```
Browser (mentor page, client component)
  → POST /api/ai/mentor            (session cookie + same-origin check)
    → runMentor()                  (bounded tool loop, structured output)
      → tools.ts                   (4 read-only tools, strict argument schemas)
        → StudentData              (Prisma adapter, scoped by session user id)
      → provider.ts                (OpenAI-compatible chat completions, server-side key)
  → POST /api/ai/study-plans/confirm  (ownership, expiry, access recheck, idempotent write)
```

The agent core is deliberately framework-agnostic: `provider.ts` is behind a `ChatModel`
interface, `tools.ts` sits on a `StudentData` interface, and `mentor.ts` knows nothing about
Prisma or Next. Lifting it into FastAPI later means implementing `StudentData` with `httpx`
against LMS endpoints — no rewrite of the loop or the prompt.

## 5. Tool mapping

| Brief tool | Implementation | Scope enforcement |
|---|---|---|
| `get_student_progress` | `get_student_progress` | `enrollment.findMany({ userId })`; optional `course_id` must be one of them |
| `get_student_grades` | `get_student_grades` | Submissions/attempts filtered by `userId` and enrolled course ids |
| `get_pending_assignments` | `get_pending_assignments` | `course.enrollments.some({ userId })`, `submissions.none({ userId })` |
| `search_course_content` | `search_course_content` | `module.course.enrollments.some({ userId })` inside the query |
| `generate_study_plan` | Not a tool. The plan is a validated field of the structured answer | Zod limits: 1–6 tasks, 5–120 minutes each |
| `save_study_plan` | `POST /api/ai/study-plans/confirm` — never model-callable | Ownership + status + expiry + live enrollment recheck |
| `send_notification` | Deliberately absent (Later phase) | — |

Student identity is `ctx.userId` from the session. Tool arguments are `z.strictObject`, so a model
that emits `student_id: "someone-else"` gets a validation error and the data layer is never
reached (covered by a test).

## 6. Contracts added

- `POST /api/ai/mentor` — `{ message, course_id? }` → `{ requestId, answer, weakTopics, plan, sources, limitations, proposalId, requiresConfirmation }`.
  401 unauth · 403 role/cross-origin/not-enrolled · 429 quota · 502 unusable model output · 503 not configured/model down · 504 timeout · 500 unexpected.
- `POST /api/ai/study-plans/confirm` — `{ proposal_id }` → `{ status: "saved" | "already_saved", plan }`; 404 not found/not yours · 410 expired · 403 course access lost.
- `GET /api/ai/study-plans` was **not** added: the mentor page is a server component and reads
  saved plans directly, so there is one less surface to secure.
- `/health` was **not** added: the app already has routes and the platform health check; a
  bare health endpoint would be the only thing in a Python service that does not exist here.

## 7. Data changes (additive only)

- `StudyPlan` — `userId`, optional `courseId` (plain string: a plan outlives a course), `title`,
  `summary`, `status` (`PROPOSED | SAVED | EXPIRED`), `expiresAt`, `savedAt`, `createdAt`.
- `StudyPlanTask` — title, detail, minutes, position.
- `AiAuditEvent` — `userId`, `requestId`, `type`, `tool`, `ok`, `detail`, `createdAt`. No prompts,
  no answers, no student content.
- Back-relations on `User` only. No existing column, index or relation was changed.

## 8. Security properties and where they live

| Property | Where |
|---|---|
| Identity never from the model or request body | `route.ts` uses `getCurrentUser()`; `ctx.userId` only |
| Role gate | `requireUserPage(["STUDENT"])` and a 403 in the route |
| CSRF | `isSameOriginRequest` requires `Origin` to match `Host` on both POSTs |
| Cross-student access | Strict tool args + `userId` inside every Prisma `where` |
| Prompt injection via course text | System prompt rule 3 treats documents as data; permissions are enforced in code, so injected text cannot grant anything |
| Fabricated citations | `sources` are built from retrieval rows, never from model text |
| Officially binding actions | Agent cannot touch grades, attendance, enrollment, or write a SAVED plan |
| Replay / double click | `updateMany({ where: { status: "PROPOSED" } })` — zero rows on replay, then reported as `already_saved` |
| Expiry | 30-minute proposal TTL, rechecked at confirm; stale rows marked `EXPIRED` |
| Cost/DoS | `maxSteps` (default 5), hard 6 tool-call budget, 25 s timeout, 20 requests/hour/user (in-memory, per instance) |
| Secrets | `LUMEN_AI_API_KEY` read server-side only; `.env.example` holds placeholders |
| Error handling | Typed errors map to 502/503/504; a model outage cannot break LMS pages |

## 9. Acceptance criteria → evidence

| Criterion | Evidence |
|---|---|
| Student asks what to study and gets a grounded plan | `mentor.test.ts` "uses the tools the model selects…" |
| Agent selects tools rather than a static prompt | Same test asserts the data layer was called with the session user id |
| Missing data is stated, not invented | Prompt rules 4–5 + `limitations` field; `lms-data.ts` returns `note` when empty |
| Cross-student attempts rejected | "rejects a student id smuggled into tool arguments…" and "another student's proposal is indistinguishable from a missing one" |
| Saving requires confirmation; duplicates/expired cannot write | `proposal-rules.test.ts` (4 rules) + conditional update in `plans.ts` |
| Model outage / timeout → usable error state | 503/504 mapping + `mentor.error.*` UI states with retry |
| Existing workflows unaffected | Additive schema only; no existing file's behaviour changed except nav entries |
| No secrets committed | `.env.example` placeholders only; key is read at runtime |
| Tests cover tool selection, output, authorization, approved actions | 14 tests across two files |

## 10. Run it

```bash
# local database with the new tables (this repo's .env points at a remote libsql DB)
DATABASE_URL="file:$PWD/dev.db" npx prisma db push
DATABASE_URL="file:$PWD/dev.db" npm run dev

npm run typecheck
npm test
```

Set `LUMEN_AI_API_KEY` in `.env` to enable answers; without it the page shows the "not
configured" state instead of failing.

## 11. Known limitations and the next step

- Remote (Turso) schema still needs the three new tables — needs your approval, then
  `DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… node scripts/apply-schema.mjs` once
  `prisma/schema.sql` is regenerated (`npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`).
- Retrieval is keyword-based; no semantic search, no embeddings.
- Weak topics are score-derived, not syllabus-tagged.
- The quota is per server instance, not global.
- Model output quality is unevaluated: the next step is a small evaluation set of realistic
  student questions against the seeded demo data before any teacher-facing feature.
