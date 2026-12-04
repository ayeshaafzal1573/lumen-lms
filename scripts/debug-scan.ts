import "dotenv/config";
import { prisma } from "../src/lib/prisma-client";

async function main() {
  const courseId = process.argv[2];
  const since = new Date(Date.now() - 30*86400000);
  const enr = await prisma.enrollment.findFirst({ where: { courseId } });
  const sid = enr!.userId;
  console.log("student", sid);
  const sessions = await prisma.classSession.findMany({ where: { courseId, date: { gte: since } }, include: { records: { where: { userId: sid } } } });
  let attended=0, eligible=0;
  for (const s of sessions) {
    const rec = s.records[0];
    if (!rec) continue;
    eligible++;
    if (rec.status==="PRESENT"||rec.status==="LATE") attended++;
    if (rec.status==="EXCUSED") eligible--;
  }
  console.log("attendance", attended, eligible, "sessions", sessions.length);

  const subs = await prisma.submission.findMany({ where: { userId: sid, assignment: { courseId }, gradedAt: { gte: since } } });
  let earned=0, possible=0;
  for (const sub of subs) {
    if (sub.score===null) continue;
    const a = await prisma.assignment.findUnique({ where: { id: sub.assignmentId } });
    earned += sub.score; possible += a?.points ?? 100;
  }
  const qas = await prisma.quizAttempt.findMany({ where: { userId: sid, quiz: { courseId }, submittedAt: { gte: since } } });
  for (const qa of qas) { earned += qa.correct; possible += qa.total; }
  console.log("assessment", earned, possible, "subs", subs.length, "quizzes", qas.length);

  const now = new Date();
  const assignments = await prisma.assignment.findMany({ where: { courseId, dueAt: { lt: now, gte: since } } });
  let overdue=0;
  for (const a of assignments) {
    const sub = await prisma.submission.findUnique({ where: { assignmentId_userId: { assignmentId: a.id, userId: sid } } });
    if (!sub) overdue++;
  }
  console.log("overdue", overdue, "assignments", assignments.length);
}
main().finally(()=>prisma.$disconnect());
