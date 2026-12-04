import "dotenv/config";
import { prisma } from "../src/lib/prisma-client";
import { computeSupport } from "../src/lib/rescue/support-score";

async function main() {
  const courseId = process.argv[2];
  const since = new Date(Date.now() - 30*86400000);
  const enrs = await prisma.enrollment.findMany({ where: { courseId } });
  for (const enr of enrs) {
    const sid = enr.userId;
    const sessions = await prisma.classSession.findMany({ where: { courseId, date: { gte: since } }, include: { records: { where: { userId: sid } } } });
    let attended=0, eligible=0;
    for (const s of sessions) { const rec=s.records[0]; if(!rec)continue; eligible++; if(rec.status==="PRESENT"||rec.status==="LATE")attended++; if(rec.status==="EXCUSED")eligible--; }
    const subs = await prisma.submission.findMany({ where: { userId: sid, assignment: { courseId }, gradedAt: { gte: since } } });
    let earned=0, possible=0, ac=0;
    for (const sub of subs) { if(sub.score===null)continue; const a=await prisma.assignment.findUnique({where:{id:sub.assignmentId}}); earned+=sub.score; possible+=a?.points??100; ac++; }
    const qas = await prisma.quizAttempt.findMany({ where: { userId: sid, quiz: { courseId }, submittedAt: { gte: since } } });
    for (const qa of qas){ earned+=qa.correct; possible+=qa.total; ac+=1; }
    const now=new Date();
    const assignments=await prisma.assignment.findMany({where:{courseId,dueAt:{lt:now,gte:since}}});
    let overdue=0;
    for(const a of assignments){const sub=await prisma.submission.findUnique({where:{assignmentId_userId:{assignmentId:a.id,userId:sid}}});if(!sub)overdue++;}
    const res=computeSupport({
      attendance: eligible>0?{attended,eligible}:undefined,
      assessment: possible>0?{earned,possible,count:ac}:undefined,
      overdue:{count:overdue},
      asOf:new Date().toISOString(),
    });
    console.log(sid.slice(-6), "score", res.score, res.band, "signals", res.observedSignals.join(","));
  }
}
main().finally(()=>prisma.$disconnect());
