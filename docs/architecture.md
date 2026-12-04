# Lumen Rescue — Architecture

## Overview
Lumen Rescue is an additive academic support workflow layered on the existing Next.js 16 + Prisma/Turso LMS. It does not replace the LMS or the AI mentor; it adds detection, diagnosis, approved intervention, reassessment and adaptation.

## Components
- `src/lib/rescue/support-score.ts` — deterministic support heuristic (pure).
- `src/lib/rescue/case-service.ts` / `case-state.ts` — case lifecycle + state machine.
- `src/lib/rescue/scan-service.ts` — bounded, idempotent course scan.
- `src/lib/rescue/diagnostic-service.ts` — server-side scoring + mastery updates.
- `src/lib/rescue/mastery.ts` — concept graph validation + mastery computation.
- `src/lib/rescue/intervention-service.ts` — validated plan proposal + approval.
- `src/app/api/rescue/*` — thin HTTP handlers with session RBAC.
- `src/app/api/learning-dna/*` — concept graph + mastery.
- `src/app/(app)/rescue/page.tsx` — student workspace.
- `src/app/(app)/teach/rescue/page.tsx` — instructor intervention center.
- `src/app/(app)/learning-dna/page.tsx` — Learning DNA view.

## Data flow
1. Scan (instructor/admin) → evidence snapshot → case if support suggested.
2. Student starts diagnostic → server selects reviewed questions → scores server-side → updates mastery.
3. Propose → validated draft plan (PROPOSED).
4. Confirm → ACTIVE plan with tasks.
5. Reassess → follow-up diagnostic → improvement metric → adapt or escalate.

## Safety
- Identity from session only; no client-supplied IDs.
- No official grade/enrollment/attendance mutation.
- Plan activation requires explicit approval with version check (idempotent).
- Heuristic labeled unvalidated; no sensitive-attribute predictors.
- Provider keys server-side only.