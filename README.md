# Lumen LMS

A modern, full-stack **Learning Management System** for **schools, colleges and universities**. It covers lessons, attendance, timetables, assignments, quizzes, gradebooks, a parent portal and verifiable certificates, with English/اردو (RTL) and light/dark themes.

> **Live demo:** <https://lumen-lms-864161443017.asia-south1.run.app> — one-click sign-in as Student, Teacher, Parent or Admin from the login page (all demo passwords are `password123`).

## Highlights

- **One app, three kinds of institution.** The admin picks School, College or University, and the vocabulary changes everywhere: Subject/Teacher/Term for a school, Course/Instructor/Semester for a university.
- **Students.** "Continue learning" on the dashboard, a video and reading lesson player, assignments with feedback, auto-graded quizzes, grades, attendance history, a weekly timetable, a month calendar, discussions and certificates.
- **Teachers.** Curriculum builder, a one-screen attendance register (P / L / A / E), class timetable slots, a quiz builder, a grading queue, a gradebook with CSV export, at-risk detection (progress, scores, attendance) and one-click nudges.
- **Parents.** A dashboard for each linked child (attendance, average, progress), a full report page, and notifications when the child is absent or gets a grade.
- **Admins.** Institution settings, user and role management, parent–child linking, and platform analytics.
- **UX.**
  - Pastel design system (mint, butter, sky) with light, dark and system themes
  - English and Urdu, with a full right-to-left layout
  - Mobile-first, with an app-style bottom tab bar
  - Installable as a PWA
  - Loading skeletons on every page
  - Click-to-load video embeds

## Tech stack

Next.js 16 (App Router, Server Components, Server Actions) · TypeScript · Prisma 7 + libSQL (SQLite locally, Turso in production) · Tailwind CSS 4 · Zod 4 · bcrypt with database-backed sessions.

## Run locally

```bash
npm install
cp .env.example .env
npm run setup        # generate client, create SQLite db, seed demo data
npm run dev          # http://localhost:3000
```

`npm run dev` compiles each page the first time you open it. To see real speed, run `npm run build && npm start`.

## Lumen AI mentor

The student mentor lives in the app (`/mentor`) and answers from the signed-in student's own
records through four read-only tools: progress, grades, pending work and a keyword search over
enrolled course lessons. It never writes grades, attendance or enrollment, and a suggested study
plan is only stored after the student confirms it in the UI.

```bash
# server-side only; leave empty to run the LMS without AI
LUMEN_AI_API_KEY=""          # any OpenAI-compatible key
LUMEN_AI_BASE_URL="https://api.openai.com/v1"
LUMEN_AI_MODEL="gpt-4o-mini"
```

The student identity always comes from the session cookie, never from the model. Each request is
bounded (model turns, tool calls, timeout, per-user quota) and tools, plans and confirmations live
in `src/lib/ai/`. Design notes and the repository audit are in
[docs/lumen-ai-phase-0.md](docs/lumen-ai-phase-0.md).

```bash
npm test        # agent + confirmation + rescue tests (node:test, no API key needed)
npm run db:seed-rescue  # synthetic concept graph + demo support case
```

## Deploy to Google Cloud Run

The repo ships a `Dockerfile`, so Cloud Run builds it from source without any local tooling. Every page
is rendered on demand, so the image build never touches the database; `DATABASE_URL` and
`DATABASE_AUTH_TOKEN` are read at runtime and the app listens on `PORT` (8080 in the image).

Cloud Run needs the three AI tables, which `prisma db push` cannot reach over `libsql://`. The
additive, idempotent migration in `scripts/apply-ai-schema.mjs` creates them and nothing else:

```bash
DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" npm run db:apply-ai
```

1. In [Cloud Shell](https://console.cloud.google.com/cloudshell?project=gdp-event-xtjfg7), upload the
   project archive (it excludes `node_modules`, `.next`, `.env` and the local database) and unpack it:
   ```bash
   unzip lumen-lms-deploy.zip -d lumen-lms && cd lumen-lms
   ```
2. Deploy with the helper script, passing the same values as your `.env`:
   ```bash
   DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" LUMEN_AI_API_KEY="…" \
     bash scripts/deploy-cloud-run.sh
   ```
   It targets project `gdp-event-xtjfg7`, region `asia-south1` and a public (unauthenticated) service.
   To do it by hand instead:
   ```bash
   gcloud config set project gdp-event-xtjfg7
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   gcloud run deploy lumen-lms --source . --region asia-south1 --allow-unauthenticated \
     --memory 1Gi --set-env-vars "DATABASE_URL=libsql://…,DATABASE_AUTH_TOKEN=…,LUMEN_AI_API_KEY=…"
   ```
3. Open the printed service URL, sign in with a demo account (`password123`) and check `/mentor`.

A public Cloud Run service means anyone with the URL can use the demo accounts, so treat the data as
throwaway. Without `LUMEN_AI_API_KEY` the rest of the LMS works normally and `/mentor` shows its
"AI not configured" state.

## Deploy to Vercel

A Vercel deployment cannot write to a local SQLite file, so production needs a hosted [Turso](https://turso.tech) database (it has a free tier).

1. Create the database:
   ```bash
   turso db create lumen
   turso db show lumen --url          # → libsql://…
   turso db tokens create lumen       # → token
   ```
2. Create the tables and load the demo data:
   ```bash
   npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script > schema.sql
   turso db shell lumen < schema.sql
   DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" npm run db:seed
   ```
3. In Vercel, import the GitHub repo and add these environment variables:
   - `DATABASE_URL` = `libsql://…`
   - `DATABASE_AUTH_TOKEN` = the token
4. Deploy. The build runs `prisma generate` automatically.

## License

Proprietary — © 2026 Ayesha Afzal. All rights reserved. See [LICENSE](LICENSE). The source code may not be copied, reused or redistributed without written permission.
