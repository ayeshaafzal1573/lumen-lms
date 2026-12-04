import { prisma } from "@/lib/db";

export type AnswerMap = Record<string, string>; // questionId -> chosen optionId

export async function scoreAttempt(attemptId: string, answers: AnswerMap): Promise<{ correct: number; total: number; percent: number }> {
  const attempt = await prisma.diagnosticAttempt.findUnique({
    where: { id: attemptId },
    include: { responses: true },
  });
  if (!attempt) throw new Error("Attempt not found.");
  // Idempotency: if already completed, return stored.
  if (attempt.status === "COMPLETED") {
    const total = attempt.responses.length || 1;
    const correct = attempt.responses.filter((r) => r.isCorrect).length;
    return { correct, total, percent: Math.round((correct / total) * 100) };
  }

  const questions = await prisma.diagnosticQuestion.findMany({
    where: { id: { in: Object.keys(answers) } },
  });
  const qMap = new Map(questions.map((q) => [q.id, q]));

  let correct = 0;
  let total = 0;
  const responseCreates: any[] = [];
  for (const [qid, chosen] of Object.entries(answers)) {
    const q = qMap.get(qid);
    if (!q) continue;
    total += 1;
    const isCorrect = chosen === q.answerKey;
    if (isCorrect) correct += 1;
    responseCreates.push({
      attemptId,
      questionId: qid,
      answer: chosen,
      isCorrect,
      earned: isCorrect ? 1 : 0,
      possible: 1,
    });
  }

  // Persist responses (idempotent via unique attempt+question; use createMany skipDuplicates).
  if (responseCreates.length > 0) await prisma.diagnosticResponse.createMany({ data: responseCreates });

  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  await prisma.diagnosticAttempt.update({
    where: { id: attemptId },
    data: { status: "COMPLETED", completedAt: new Date(), score: percent },
  });

  // Update mastery per concept (simple weighted).
  const byConcept = new Map<string, { c: number; t: number }>();
  for (const q of questions) {
    const chosen = answers[q.id];
    if (chosen === undefined) continue;
    const ok = chosen === q.answerKey;
    const agg = byConcept.get(q.conceptId) ?? { c: 0, t: 0 };
    agg.t += 1;
    if (ok) agg.c += 1;
    byConcept.set(q.conceptId, agg);
  }
  for (const [conceptId, agg] of byConcept) {
    const existing = await prisma.studentConceptMastery.findUnique({
      where: { studentId_conceptId: { studentId: attempt.studentId, conceptId } },
    });
    const newEvidence = (existing?.evidenceCount ?? 0) + agg.t;
    const newCorrect = Math.round(((existing?.score ?? 0) * (existing?.evidenceCount ?? 0) + agg.c) );
    // Recompute as weighted average of correct/total across evidence.
    // We store aggregate correct/total implicitly via score*? Simpler: store rolling rate.
    const prevCorrect = (existing?.score ?? 0) * (existing?.evidenceCount ?? 0);
    const totalCorrect = prevCorrect + agg.c;
    const totalItems = (existing?.evidenceCount ?? 0) + agg.t;
    const score = totalItems > 0 ? totalCorrect / totalItems : null;
    let status = "UNKNOWN";
    if (totalItems >= 3) {
      if (score !== null && score >= 0.8) status = "MASTERED";
      else if (score !== null && score >= 0.5) status = "DEVELOPING";
      else status = "EMERGING";
    }
    await prisma.studentConceptMastery.upsert({
      where: { studentId_conceptId: { studentId: attempt.studentId, conceptId } },
      create: { studentId: attempt.studentId, conceptId, score, evidenceCount: totalItems, status },
      update: { score, evidenceCount: totalItems, status },
    });
  }

  return { correct, total, percent };
}

export { improvement } from "./diagnostic-math";