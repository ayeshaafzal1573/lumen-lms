// Creates all tables in a hosted Turso/libSQL database without needing the Turso CLI.
// Usage: DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… node scripts/apply-schema.mjs
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL;
if (!url?.startsWith("libsql://")) throw new Error("Set DATABASE_URL to your libsql:// Turso URL");
const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
await db.executeMultiple(readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8"));
const { rows } = await db.execute("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'");
console.log(`Schema applied: ${rows[0].n} tables`);
