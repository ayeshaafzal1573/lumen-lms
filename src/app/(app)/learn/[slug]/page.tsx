import Link from "next/link";
import { unenroll } from "@/actions/learn";
import { requireUserPage } from "@/lib/auth/user";
import { getCurriculum, requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "@/components/form";
import { Card, LinkButton, Progress } from "@/components/ui";
import { AwardIcon, CheckIcon, DocIcon, PlayIcon } from "@/components/icons";

export default async function CourseContent({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ completed?: string }> }) {
  const { slug } = await params;
  const { completed } = await searchParams;
  const user = await requireUserPage();
  const { t } = await getI18n();
  const { course, enrollment } = await requireCourseView(slug, user);
  const curriculum = await getCurriculum(course.id, user.id);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        {(completed || enrollment?.completedAt) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-mint-soft to-butter-soft px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-full bg-butter text-butter-ink"><AwardIcon /></span>
              <div>
                <div className="font-bold text-mint-ink">{t("learn.complete")} 🎓</div>
                <div className="text-sm text-muted">{t("learn.certReady")}</div>
              </div>
            </div>
            {enrollment && <LinkButton href={`/verify/${enrollment.id}`} size="sm">{t("certs.view")}</LinkButton>}
          </div>
        )}
        {curriculum.modules.map((m, i) => {
          const done = m.lessons.filter((l) => l.done).length;
          return (
            <Card key={m.id} className="overflow-hidden">
              <div className="flex items-center gap-4 border-b border-line px-5 py-4">
                <span className={cn("flex size-10 items-center justify-center rounded-xl font-bold", done === m.lessons.length && m.lessons.length ? "bg-mint text-on-mint" : "bg-soft text-muted")}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display font-bold">{m.title}</h2>
                  <div className="mt-1 flex items-center gap-2">
                    <Progress value={m.lessons.length ? (done / m.lessons.length) * 100 : 0} className="h-1.5 max-w-32" />
                    <span className="text-xs text-muted">{done}/{m.lessons.length}</span>
                  </div>
                </div>
              </div>
              <ul>
                {m.lessons.map((l) => (
                  <li key={l.id}>
                    <Link href={`/learn/${slug}/lessons/${l.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-soft">
                      <span className={cn("flex size-7 items-center justify-center rounded-full", l.done ? "bg-mint text-on-mint" : l.type === "VIDEO" ? "bg-sky-soft text-sky-ink" : "bg-soft text-muted")}>
                        {l.done ? <CheckIcon className="size-3.5" /> : l.type === "VIDEO" ? <PlayIcon className="size-3" /> : <DocIcon className="size-3.5" />}
                      </span>
                      <span className={cn("flex-1 font-medium", l.done && "text-muted")}>{l.title}</span>
                      <span className="text-xs text-faint">{t("common.minutes", { n: l.durationMin })}</span>
                    </Link>
                  </li>
                ))}
                {m.lessons.length === 0 && <li className="px-5 py-4 text-sm text-faint">{t("learn.noLessons")}</li>}
              </ul>
            </Card>
          );
        })}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        {curriculum.nextLesson && (
          <Card className="overflow-hidden">
            <div className="bg-mint-soft px-5 py-3 text-xs font-bold tracking-wider text-mint-ink uppercase">{t("learn.upNext")}</div>
            <div className="p-5">
              <div className="font-bold">{curriculum.nextLesson.title}</div>
              <div className="text-sm text-muted">{curriculum.nextLesson.moduleTitle}</div>
              <LinkButton href={`/learn/${slug}/lessons/${curriculum.nextLesson.id}`} className="mt-4 w-full">
                <PlayIcon className="size-4" /> {curriculum.done === 0 ? t("learn.start") : t("dash.resume")}
              </LinkButton>
            </div>
          </Card>
        )}
        {enrollment && !enrollment.completedAt && (
          <form action={unenroll} className="text-center">
            <input type="hidden" name="courseId" value={course.id} />
            <ConfirmButton message={t("learn.leaveConfirm")} className="text-xs font-semibold text-faint hover:text-peach-ink">
              {t("learn.leave")}
            </ConfirmButton>
          </form>
        )}
      </aside>
    </div>
  );
}
