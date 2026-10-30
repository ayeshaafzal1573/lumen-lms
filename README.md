# Lumen LMS

A modern, full-stack **Learning Management System** for **schools, colleges and universities**. It covers lessons, attendance, timetables, assignments, quizzes, gradebooks, a parent portal and verifiable certificates, with English/اردو (RTL) and light/dark themes.

> **Live demo:** one-click sign-in as Student, Teacher, Parent or Admin from the login page (all demo passwords are `password123`).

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
