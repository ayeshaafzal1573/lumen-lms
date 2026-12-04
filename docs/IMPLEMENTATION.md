# Lumen LMS — Implementation Documentation

Repository: `lumen-lms` · Stack: Next.js 16 (App Router), TypeScript, Prisma + libSQL/Turso, Tailwind CSS · Date: December 2026

---

## 1. What was implemented

This repository contains the **Lumen LMS** plus two additive layers built on top of it without rewriting the base application:

1. **Lumen AI — Agentic layer** (`src/lib/ai/`): a multi-role, tool-using AI mentor embedded in the LMS. Grounded, role-scoped, read-only, confirm-before-write, bounded, audited.
2. **Lumen Rescue — Closed-loop academic intervention** (`src/lib/rescue/`): evidence-backed detection → diagnostic → approved plan → reassessment → adaptation, with Learning DNA and instructor scan tools.
3. **Gemini provider support**: the AI layer now runs on Google Gemini (`gemini-2.5-flash`) in addition to any OpenAI-compatible endpoint, selectable via environment variables.

No framework was replaced. All changes are additive: existing routes, roles, design system, localization, deployment and data remain intact.

---

## 2. Lumen AI — Agentic layer

### 2.1 Architecture

Single Next.js deployment. The AI layer is a library plus two route handlers:

- `src/lib/ai/config.ts` — environment-driven config (provider, key, base URL, model, timeout, max steps). Returns `null` when unconfigured → routes answer `503`.
- `src/lib/ai/provider.ts` — `ChatModel` interface with two adapters: OpenAI-compatible (`fetch`) and Gemini (REST, with `thoughtSignature` capture/resend and recursive schema sanitization to drop `additionalProperties`, which Gemini rejects).
- `src/lib/ai/mentor.ts` — role-aware system prompt, bounded loop (max 4 turns, max 6 tool calls), JSON parsing + one repair attempt.
- `src/lib/ai/tools.ts` — per-role tool schemas (strict zod), dispatch.
- `src/lib/ai/lms-data.ts`, `staff-data.ts` — Prisma data surface, always user-scoped.
- `src/lib/ai/plans.ts`, `proposal-rules.ts` — study plan proposal/confirmation with idempotency + expiry.
- `src/lib/ai/audit.ts`, `rate-limit.ts`, `http.ts` — audit trail, per-user quota (20/hour), same-origin check, JSON responses.

Routes: `POST /api/ai/mentor`, `POST /api/ai/study-plans/confirm`. UI: `/mentor` page + `ai-mentor` component for all four roles.

### 2.2 Role-based tools

| Role | Tools |
| --- | --- |
| Student | `get_student_progress`, `get_student_grades`, `get_pending_assignments`, `search_course_content` |
| Instructor | `get_course_health`, `get_course_roster`, `get_ungraded_submissions`, `get_upcoming_deadlines`, `search_course_content` |
| Admin | `get_institution_overview`, `get_course_health`, `get_ungraded_submissions`, `get_upcoming_deadlines` |
| Parent | `get_children_overview`, `get_children_missing_work` |

Scope is enforced by session identity: students see only their enrolments, instructors only courses they teach, guardians only linked children, admins only aggregates + course health. Tool arguments are parsed with strict schemas; unknown keys (e.g. `student_id`) are rejected.

### 2.3 Structured output

The model must finish with JSON only: `{ answer, weak_topics, study_plan, limitations }`. `study_plan` is dropped server-side for non-students. Citations come only from server-side retrieval. Answers render as plain text with `dir="auto"` (Urdu/RTL safe).

### 2.4 Security & governance

- Identity always from the signed-in session cookie; never from the request body.
- Course access re-checked in the DB per role.
- CSRF: `isSameOriginRequest()` on both POST routes.
- Read-only: no write tool; only a `PROPOSED` plan that becomes `SAVED` via a separate explicit confirm request with ownership, expiry and fresh enrolment checks (idempotent double-save updates zero rows).
- Bounds: max 4 model turns, max 6 tool calls, `max_tokens` 800, 25 s timeout, 20 questions/user/hour, 1000-char question limit.
- Audit: `AiAuditEvent` records user, request id, tool, success, short detail — never prompts, answers or learner content.
- Secrets: API key server-side only, read from env, never logged or sent to the browser.

### 2.5 Database changes

Three additive Prisma models: `StudyPlan`, `StudyPlanTask`, `AiAuditEvent`. Applied via `scripts/apply-ai-schema.mjs` (idempotent DDL) because `prisma db push` is not usable against hosted libSQL.

### 2.6 Gemini provider

- Provider switch via `LUMEN_AI_PROVIDER=gemini` + `GEMINI_API_KEY`.
- `LUMEN_AI_BASE_URL` (OpenAI-compatible) must not override the Gemini endpoint; use `GEMINI_BASE_URL` or the default `https://generativelanguage.googleapis.com/v1beta`.
- Default Gemini model: `gemini-2.5-flash`.
- Adapter fixes: capture and resend `thoughtSignature` on functionCall parts (required by Gemini 2.5 thinking models); recursively strip `additionalProperties` from tool parameter schemas (Gemini rejects them).
- Verified end-to-end: mentor endpoint returns a real answer in ~6 s with `gemini-2.5-flash`.

---

## 3. Lumen Rescue — closed-loop academic intervention

### 3.1 Domain (`src/lib/rescue/`)

- `schemas.ts` — Zod validation for rescue entities.
- `support-score.ts` — deterministic support heuristic (not an LLM risk score); thresholds ROUTINE / MONITOR / SUPPORT_SUGGESTED / INSUFFICIENT_EVIDENCE.
- `case-service.ts`, `case-state.ts` — case state machine with explicit guards and version checks.
- `diagnostic-service.ts`, `diagnostic-math.ts` — server-side diagnostic scoring; practice never touches the official gradebook.
- `mastery.ts` — Learning DNA: curated concept DAG + mastery estimate from question evidence; no evidence → UNKNOWN.
- `intervention-service.ts` — approved plan management.
- `scan-service.ts` — on-demand instructor scan (no scheduler).

### 3.2 Prisma models

12 additive rescue models (String statuses, SQLite-compatible): support cases, diagnostics, mastery, interventions, reassessments, etc. Applied via `scripts/apply-rescue-schema.mjs` (run against remote Turso; 12 tables ready).

### 3.3 API routes

`src/app/api/rescue/*`, `src/app/api/learning-dna/*`, `src/app/api/teach/courses/*`, `src/app/api/my-courses/*`.

### 3.4 UI

- `/rescue` (student) — evidence-backed detection, diagnostic, approved plan, reassessment, adaptation.
- `/learning-dna` — course picker + mastery view + "AI generated · not an official record" badge (fixed dead-end "Provide a courseId query param").
- `/teach/rescue` (instructor) — scan + case management.

### 3.5 Demo data

`scripts/seed-rescue-demo.ts` (`npm run db:seed-rescue`) seeds one course (`intro-to-python`), 6 concepts with prerequisites, 12 reviewed questions, mastery for one weak learner. Demo accounts (password `password123`): `student@lumen.demo`, `instructor@lumen.demo`, `admin@lumen.demo`, `parent@lumen.demo`.

### 3.6 Role-aware tools (rescue)

Instructor scan tools and student diagnostic tools added to `tools.ts` with new optional data methods; `mentor.test.ts` student tool list updated.

---

## 4. Configuration

All AI settings are environment variables read on the server (`src/lib/ai/config.ts`).

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `LUMEN_AI_PROVIDER` | no | `openai` | `openai` or `gemini` |
| `LUMEN_AI_API_KEY` | yes (openai) | — | Provider key; absent → 503 |
| `LUMEN_AI_BASE_URL` | no | `https://api.openai.com/v1` | OpenAI-compatible base (ignored for Gemini) |
| `LUMEN_AI_MODEL` | no | `gpt-4o-mini` / `gemini-2.5-flash` | Model id |
| `LUMEN_AI_TIMEOUT_MS` | no | `25000` (clamped 5–60 s) | Per model call |
| `LUMEN_AI_MAX_STEPS` | no | `4` (clamped 1–8) | Model turns per question |
| `GEMINI_API_KEY` | yes (gemini) | — | Gemini key |
| `GEMINI_BASE_URL` | no | `https://generativelanguage.googleapis.com/v1beta` | Gemini endpoint |
| `LUMEN_RESCUE_ENABLED` | no | `false` | Enable rescue features |
| `DATABASE_URL` / `DATABASE_AUTH_TOKEN` | yes | — | libSQL/Turso connection |

Secrets stay in `.env`; never committed or shown.

---

## 5. Running locally

```bash
npm install
cp .env.example .env        # then set DATABASE_URL, DATABASE_AUTH_TOKEN, LUMEN_AI_PROVIDER, GEMINI_API_KEY
npm run db:apply-ai         # AI tables (idempotent)
npm run db:apply-rescue     # rescue tables (idempotent)
npm run db:seed-rescue      # synthetic demo data
npm run dev                 # http://localhost:3000
```

Useful commands: `npm test` (32 tests), `npm run build`, `npm run typecheck`.

---

## 6. Testing and verification

- `npm run typecheck` — clean.
- `npm test` — 32/32 pass (17 mentor + 15 rescue).
- `npm run build` — passes.
- Live mentor smoke test with Gemini (`gemini-2.5-flash`) — returns a real answer in ~6 s.
- Learning DNA page — course picker works, no dead-end.

---

## 7. Known limitations

- Scheduler not implemented (on-demand scan only).
- Semantic retrieval not implemented (keyword search only).
- Quota is instance-local (in-memory).
- Learning outcome claims require empirical validation; demo uses synthetic data.
- Attendance tool not yet exposed to the agent.
- No streaming answers.
- Sites (Cloudflare Workers) deployment blocked: OpenNext output exports Durable Objects (`DOQueueHandler`, `DOShardedTagCache`, `BucketCachePurge`) which Sites does not support; `sites_prepare_next` rejects the worker module. Cloud Run / Vercel remain the supported hosting targets (Cloud Run packaging present: `Dockerfile`, `scripts/deploy-cloud-run.sh`).

---

## 8. Files added or changed (high level)

- `src/lib/ai/*` — provider, config, mentor loop, tools, data, plans, audit, rate limit, http.
- `src/lib/rescue/*` — schemas, support score, case service/state, diagnostic, mastery, intervention, scan.
- `prisma/schema.prisma` — AI + rescue models.
- `scripts/apply-ai-schema.mjs`, `scripts/apply-rescue-schema.mjs`, `scripts/seed-rescue-demo.ts`, `scripts/mint-session.ts`.
- `src/app/api/ai/*`, `src/app/api/rescue/*`, `src/app/api/learning-dna/*`, `src/app/api/teach/courses/*`, `src/app/api/my-courses/*`.
- `src/app/(app)/mentor/page.tsx`, `rescue/page.tsx`, `learning-dna/page.tsx`, `teach/rescue/page.tsx`.
- `docs/*` — audit, progress, architecture, evaluation, demo-script, implementation.

---

*Prepared December 2026.*
