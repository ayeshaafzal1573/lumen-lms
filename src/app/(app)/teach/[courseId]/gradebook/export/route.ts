import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/user";
import { getGradebook } from "@/lib/courses";
import { slugify } from "@/lib/utils";

function csvCell(value: unknown) {
  const s = value === null || value === undefined ? "" : String(value);
  // Quote everything and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await getCurrentUser();
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!user || !course || (user.role !== "ADMIN" && course.instructorId !== user.id)) {
    return new Response("Not found", { status: 404 });
  }
  const { columns, rows } = await getGradebook(course.id);
  const header = ["Student", "Email", ...columns.map((c) => `${c.title} (${c.kind === "quiz" ? "%" : `/${c.max}`})`), "Attendance %", "Lessons %", "Average %"];
  const lines = [
    header,
    ...rows.map((r) => [r.student.name, r.student.email, ...r.cells.map((c) => c.score), r.attendance.pct, r.lessonPct, r.average]),
  ].map((row) => row.map(csvCell).join(","));

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slugify(course.title)}-gradebook.csv"`,
    },
  });
}
