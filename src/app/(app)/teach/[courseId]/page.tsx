import Link from "next/link";
import { addLesson, addModule, deleteLesson, deleteModule, moveModule, renameModule } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { LessonFields } from "@/components/lesson-fields";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Button, Card, Input } from "@/components/ui";
import { DocIcon, PlayIcon, PlusIcon } from "@/components/icons";

export default async function CurriculumPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const modules = await prisma.module.findMany({
    where: { courseId: course.id },
    orderBy: { position: "asc" },
    include: { lessons: { orderBy: { position: "asc" }, include: { _count: { select: { progress: true } } } } },
  });

  return (
    <div className="space-y-5">
      {modules.map((m, i) => (
        <Card key={m.id} className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-soft/60 px-4 py-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-mint-soft text-sm font-bold text-mint-ink">{i + 1}</span>
            <form action={renameModule} className="flex min-w-0 flex-1 gap-2">
              <input type="hidden" name="moduleId" value={m.id} />
              <Input name="title" defaultValue={m.title} className="h-9 border-transparent bg-transparent font-bold shadow-none hover:border-line focus:bg-card" aria-label={t("teach.moduleTitle")} />
              <Button variant="ghost" size="sm">{t("teach.rename")}</Button>
            </form>
            <div className="flex gap-1">
              {(["up", "down"] as const).map((dir) => (
                <form key={dir} action={moveModule}>
                  <input type="hidden" name="moduleId" value={m.id} />
                  <input type="hidden" name="dir" value={dir} />
                  <Button variant="ghost" size="sm" disabled={(dir === "up" && i === 0) || (dir === "down" && i === modules.length - 1)} aria-label={dir}>{dir === "up" ? "↑" : "↓"}</Button>
                </form>
              ))}
              <form action={deleteModule}>
                <input type="hidden" name="moduleId" value={m.id} />
                <ConfirmButton message={t("teach.deleteModuleConfirm", { title: m.title, n: m.lessons.length })}>{t("common.delete")}</ConfirmButton>
              </form>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {m.lessons.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className={`flex size-7 items-center justify-center rounded-lg ${l.type === "VIDEO" ? "bg-sky-soft text-sky-ink" : "bg-mint-soft text-mint-ink"}`}>
                  {l.type === "VIDEO" ? <PlayIcon className="size-3.5" /> : <DocIcon className="size-3.5" />}
                </span>
                <Link href={`/teach/${course.id}/lessons/${l.id}`} className="flex-1 font-semibold hover:text-mint-ink">{l.title}</Link>
                <span className="hidden text-xs text-faint sm:inline">{t("teach.lessonStats", { n: l._count.progress, m: l.durationMin })}</span>
                <Link href={`/teach/${course.id}/lessons/${l.id}`} className="text-xs font-bold text-mint-ink">{t("common.edit")}</Link>
                <form action={deleteLesson}>
                  <input type="hidden" name="lessonId" value={l.id} />
                  <ConfirmButton message={t("teach.deleteLessonConfirm", { title: l.title })} className="text-xs font-semibold text-faint hover:text-peach-ink">{t("common.delete")}</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
          <details className="border-t border-line">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-bold text-mint-ink hover:bg-soft"><PlusIcon className="size-4" /> {t("teach.addLesson")}</summary>
            <ActionForm action={addLesson} className="px-5 pb-5" resetOnSuccess>
              <input type="hidden" name="moduleId" value={m.id} />
              <LessonFields t={t} />
              <SubmitButton className="mt-3" size="sm" pending={t("common.adding")}>{t("teach.addLesson")}</SubmitButton>
            </ActionForm>
          </details>
        </Card>
      ))}

      <Card className="border-dashed p-5">
        <ActionForm action={addModule} className="flex flex-wrap gap-2" resetOnSuccess>
          <input type="hidden" name="courseId" value={course.id} />
          <Input name="title" placeholder={t("teach.newModulePh")} required className="min-w-60 flex-1" aria-label={t("teach.moduleTitle")} />
          <SubmitButton pending={t("common.adding")}><PlusIcon className="size-4" /> {t("teach.addModule")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
