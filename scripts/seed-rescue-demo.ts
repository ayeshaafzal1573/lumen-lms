import "dotenv/config";
import { prisma } from "../src/lib/prisma-client";

async function main() {
  const course = await prisma.course.findFirst({ where: { slug: "intro-to-python" } });
  if (!course) { console.error("Course not found. Run db:seed first."); process.exit(1); }

  // Clean existing concepts for this course.
  await prisma.learningConcept.deleteMany({ where: { courseId: course.id } });

  const concepts = [
    { slug: "variables", title: "Variables", lesson: null },
    { slug: "expressions", title: "Expressions", lesson: null },
    { slug: "conditions", title: "Conditions", lesson: null },
    { slug: "loops", title: "Loops", lesson: null },
    { slug: "lists", title: "Lists", lesson: null },
    { slug: "functions", title: "Functions", lesson: null },
  ];
  const created: Record<string, string> = {};
  for (const c of concepts) {
    const row = await prisma.learningConcept.create({
      data: { courseId: course.id, slug: c.slug, title: c.title, reviewStatus: "REVIEWED" },
    });
    created[c.slug] = row.id;
  }
  // prerequisites: variables->expressions->conditions->loops->lists->functions (chain) + conditions->loops
  const edges = [
    ["expressions", "variables"],
    ["conditions", "variables"],
    ["conditions", "expressions"],
    ["loops", "conditions"],
    ["lists", "loops"],
    ["functions", "lists"],
  ];
  for (const [concept, prereq] of edges) {
    await prisma.conceptPrerequisite.create({ data: { conceptId: created[concept], prerequisiteId: created[prereq] } });
  }

  // Reviewed questions (2 per concept)
  for (const c of concepts) {
    for (let i = 0; i < 2; i++) {
      await prisma.diagnosticQuestion.create({
        data: {
          conceptId: created[c.slug],
          prompt: `Sample question ${i + 1} about ${c.title}`,
          type: "MCQ",
          options: JSON.stringify(["A", "B", "C", "D"]),
          answerKey: "A",
          difficulty: 1 + i,
          reviewStatus: "REVIEWED",
        },
      });
    }
  }

  // Seed mastery for first enrolled student.
  const enrollment = await prisma.enrollment.findFirst({ where: { courseId: course.id } });
  if (enrollment) {
    const studentId = enrollment.userId;
    // weak on loops/conditions
    await prisma.studentConceptMastery.upsert({
      where: { studentId_conceptId: { studentId, conceptId: created.loops } },
      create: { studentId, conceptId: created.loops, score: 0.4, evidenceCount: 4, status: "EMERGING" },
      update: { score: 0.4, evidenceCount: 4, status: "EMERGING" },
    });
    await prisma.studentConceptMastery.upsert({
      where: { studentId_conceptId: { studentId, conceptId: created.conditions } },
      create: { studentId, conceptId: created.conditions, score: 0.6, evidenceCount: 3, status: "DEVELOPING" },
      update: { score: 0.6, evidenceCount: 3, status: "DEVELOPING" },
    });
    await prisma.studentConceptMastery.upsert({
      where: { studentId_conceptId: { studentId, conceptId: created.variables } },
      create: { studentId, conceptId: created.variables, score: 0.9, evidenceCount: 5, status: "MASTERED" },
      update: { score: 0.9, evidenceCount: 5, status: "MASTERED" },
    });
    console.log("Seeded mastery for student", studentId);

    // Create a demo support case with low evidence so the Rescue loop is demonstrable.
    const existingCase = await prisma.academicSupportCase.findFirst({ where: { studentId, courseId: course.id } });
    if (!existingCase) {
      const c = await prisma.academicSupportCase.create({
        data: { studentId, courseId: course.id, triggerType: "DEMO", supportScore: 0.62, ruleVersion: "support-v1", status: "DETECTED" },
      });
      await prisma.supportEvidenceSnapshot.create({
        data: {
          caseId: c.id,
          attendance: JSON.stringify({ attended: 4, eligible: 12 }),
          assessment: JSON.stringify({ earned: 20, possible: 50, count: 2 }),
          overdue: JSON.stringify({ count: 3 }),
          coverage: JSON.stringify({ observed: ["attendance", "assessment", "overdue"], coverage: 1 }),
          reasonCodes: JSON.stringify(["Attendance 4/12 (33%).", "Assessment 40% across 2 graded item(s).", "3 overdue required item(s).", "Support suggested based on combined evidence."]),
          ruleVersion: "support-v1",
        },
      });
      console.log("Created demo support case", c.id);
    }
  }

  console.log("Rescue demo data seeded for course", course.slug);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
