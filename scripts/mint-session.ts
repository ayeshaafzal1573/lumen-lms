import "dotenv/config";
import { randomBytes, createHash } from "node:crypto";
import { prisma } from "../src/lib/prisma-client";

async function main() {
  const email = process.argv[2] ?? "student@lumen.demo";
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) { console.error("no user"); process.exit(1); }
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await prisma.session.create({ data: { tokenHash, userId: user.id, expiresAt: new Date(Date.now() + 14*86400000) } });
  console.log(token);
}
main().finally(() => prisma.$disconnect());
