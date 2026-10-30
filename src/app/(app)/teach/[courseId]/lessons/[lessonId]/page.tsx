import Link from "next/link";
import { notFound } from "next/navigation";
import { updateLesson } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { LessonFields } from "@/components/lesson-fields";
import { ActionForm, SubmitButton } from "@/components/form";
import { Card, CardHeader } from "@/components/ui";

export default async function EditLessonPage({ params }: { params: Promise<{ courseId: string; lessonId: string }> }) {
  const { courseId, lessonId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const lesson = await prisma.lesson.findFirst({ where: { id: lessonId, module: { courseId: course.id } } });
  if (!lesson) notFound();

  return (
    <Card>
      <CardHeader title={t("teach.editLesson")} action={<Link href={`/learn/${course.slug}/lessons/${lesson.id}`} className="text-sm font-bold text-mint-ink">{t("teach.preview")}</Link>} />
      <ActionForm action={updateLesson} className="p-5">
        <input type="hidden" name="lessonId" value={lesson.id} />
        <LessonFields values={lesson} t={t} />
        <SubmitButton className="mt-4">{t("common.save")}</SubmitButton>
      </ActionForm>
    </Card>
  );
}
