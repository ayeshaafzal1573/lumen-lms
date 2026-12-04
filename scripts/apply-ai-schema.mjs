// Adds the Lumen AI tables to an *existing* database.
//
// `prisma db push` / `prisma migrate diff` cannot talk to libsql:// URLs, so this
// script applies the additive part of prisma/schema.prisma directly. It is
// idempotent and additive only: it creates the three AI tables and their indexes
// when they are missing and never touches an existing table, column or row.
//
// Usage: DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… node scripts/apply-ai-schema.mjs
import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "StudyPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "courseId" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PROPOSED',
    "expiresAt" DATETIME NOT NULL,
    "savedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudyPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "StudyPlan_userId_status_createdAt_idx" ON "StudyPlan"("userId", "status", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "StudyPlanTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "minutes" INTEGER NOT NULL DEFAULT 15,
    "position" INTEGER NOT NULL,
    CONSTRAINT "StudyPlanTask_planId_fkey" FOREIGN KEY ("planId") REFERENCES "StudyPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "StudyPlanTask_planId_position_idx" ON "StudyPlanTask"("planId", "position")`,
  `CREATE TABLE IF NOT EXISTS "AiAuditEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "tool" TEXT,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiAuditEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "AiAuditEvent_userId_createdAt_idx" ON "AiAuditEvent"("userId", "createdAt")`,
];

const REQUIRED = ["StudyPlan", "StudyPlanTask", "AiAuditEvent"];

async function present() {
  const { rows } = await db.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`,
  );
  return rows.map((r) => String(r.name));
}

const before = await present();
for (const missing of REQUIRED) {
  if (!before.includes(missing)) console.log(`missing before: ${missing}`);
}

await db.executeMultiple(STATEMENTS.join(";\n"));

const after = await present();
const missingNow = REQUIRED.filter((t) => !after.includes(t));
if (missingNow.length) {
  throw new Error(`AI tables still missing: ${missingNow.join(", ")}`);
}
console.log(`AI schema ready: ${REQUIRED.join(", ")} (${after.length} tables total)`);
