import { prisma } from "@/lib/db";
import { createOrGetCase } from "./case-service";
import { computeSupport } from "./support-score";

const WINDOW_DAYS = 30;

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

export async function scanCourse(params: {
  courseId: string;
  actorId: string;
  idempotencyKey?: string;
}): Promise<{ runId: string; processed: number; created: number; errors: number }> {
  const key = params.idempotencyKey ?? `scan:${params.courseId}:${new Date().toISOString().slice(0, 10)}`;
  // Idempotency: reuse existing run.
  const existing = await prisma.rescueScanRun.findUnique({ where: { idempotencyKey: key } });
  if (existing && existing.status === "COMPLETED") {
    return { runId: existing.id, processed: existing.processedCount, created: existing.createdCount, errors: existing.errorCount };
  }

  const run = existing ?? await prisma.rescueScanRun.create({
    data: { idempotencyKey: key, status: "RUNNING" },
  });

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: params.courseId },
    include: { user: true },
  });

  let processed = 0;
  let created = 0;
  let errors = 0;

  const since = daysAgo(WINDOW_DAYS);
  for (const enr of enrollments) {
    try {
      const studentId = enr.userId;

      // Attendance: sessions in window.
      const sessions = await prisma.classSession.findMany({
        where: { courseId: params.courseId, date: { gte: since } },
        include: { records: { where: { userId: studentId } } },
      });
      let attended = 0;
      let eligible = 0;
      for (const s of sessions) {
        const rec = s.records[0];
        if (!rec) continue;
        eligible += 1;
        if (rec.status === "PRESENT" || rec.status === "LATE") attended += 1;
        // EXCUSED sessions excluded from denominator? Spec: excused/cancelled treatment. We exclude excused from eligible.
        if (rec.status === "EXCUSED") { eligible -= 1; }
      }

      // Assessment: graded submissions + quiz attempts in window.
      const submissions = await prisma.submission.findMany({
        where: { userId: studentId, assignment: { courseId: params.courseId }, gradedAt: { gte: since } },
      });
      let earned = 0;
      let possible = 0;
      for (const sub of submissions) {
        if (sub.score === null) continue;
        // need assignment points
        const a = await prisma.assignment.findUnique({ where: { id: sub.assignmentId } });
        earned += sub.score;
        possible += a?.points ?? 100;
      }
      const quizAttempts = await prisma.quizAttempt.findMany({
        where: { userId: studentId, quiz: { courseId: params.courseId }, submittedAt: { gte: since } },
      });
      for (const qa of quizAttempts) {
        earned += qa.correct;
        possible += qa.total;
      }
      const assessmentCount = submissions.filter((s) => s.score !== null).length + quizAttempts.length;

      // Overdue: assignments due in window, not submitted.
      const now = new Date();
      const assignments = await prisma.assignment.findMany({
        where: { courseId: params.courseId, dueAt: { lt: now, gte: since } },
      });
      let overdueCount = 0;
      for (const a of assignments) {
        const sub = await prisma.submission.findUnique({ where: { assignmentId_userId: { assignmentId: a.id, userId: studentId } } });
        if (!sub) overdueCount += 1;
      }

      const result = computeSupport({
        attendance: eligible > 0 ? { attended, eligible } : undefined,
        assessment: possible > 0 ? { earned, possible, count: assessmentCount } : undefined,
        overdue: { count: overdueCount },
        asOf: new Date().toISOString(),
      });

      processed += 1;

      if (result.band === "SUPPORT_SUGGESTED" || result.band === "MONITOR") {
        const { id: caseId, created: wasCreated } = await createOrGetCase({
          studentId,
          courseId: params.courseId,
          triggerType: "SCAN",
          supportScore: result.score,
          ruleVersion: result.ruleVersion,
        });
        // Save evidence snapshot.
        await prisma.supportEvidenceSnapshot.create({
          data: {
            caseId,
            attendance: JSON.stringify({ attended, eligible }),
            assessment: JSON.stringify({ earned, possible, count: assessmentCount }),
            overdue: JSON.stringify({ count: overdueCount }),
            coverage: JSON.stringify({ observed: result.observedSignals, coverage: result.coverage }),
            reasonCodes: JSON.stringify(result.reasons),
            ruleVersion: result.ruleVersion,
          },
        });
        if (wasCreated) created += 1;
      }
    } catch (e) {
      errors += 1;
    }
  }

  await prisma.rescueScanRun.update({
    where: { id: run.id },
    data: { status: "COMPLETED", endedAt: new Date(), processedCount: processed, createdCount: created, errorCount: errors },
  });

  return { runId: run.id, processed, created, errors };
}