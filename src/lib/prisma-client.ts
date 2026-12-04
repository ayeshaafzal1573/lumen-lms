import { PrismaLibSQL } from "@prisma/adapter-libsql/web";
import { PrismaClient } from "@/generated/prisma/wasm";

/*
 * One Prisma client per process, shared via globalThis so hot reloads don't open new connections.
 * Works with a local SQLite file (file:./dev.db) or a hosted Turso database (libsql://…).
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaLibSQL({
    url: process.env.DATABASE_URL ?? "file:./dev.db",
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  return new PrismaClient({ adapter });
}

export const prisma = (globalForPrisma.prisma ??= createClient());
