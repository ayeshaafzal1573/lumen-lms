import Link from "next/link";
import { notFound } from "next/navigation";
import { completeLesson } from "@/actions/learn";
import { requireUserPage } from "@/lib/auth/user";
import { getCurriculum, requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { ytThumb } from "@/lib/images";
import { cn, toEmbedUrl } from "@/lib/utils";
import { Markdown } from "@/components/markdown";
import { SubmitButton } from "@/components/form";
import { LiteVideo } from "@/components/video";
import { Badge, Card, LinkButton, Progress } from "@/components/ui";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ClockIcon, PlayIcon, DocIcon } from "@/components/icons";

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const user = await requireUserPage();
  const { t } = await getI18n();
  const { course, enrollment } = await requireCourseView(slug, user);
  const curriculum = await getCurriculum(course.id, user.id);
  const idx = curriculum.lessons.findIndex((l) => l.id === lessonId);
  if (idx === -1) notFound();
  const lesson = curriculum.lessons[idx]!;
  const prev = curriculum.lessons[idx - 1];
  const next = curriculum.lessons[idx + 1];
  const embed = lesson.type === "VIDEO" ? toEmbedUrl(lesson.videoUrl) : null;
  const yt = lesson.videoUrl && /(?:v=|youtu\.be\/)([\w-]{11})/.exec(lesson.videoUrl)?.[1];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <article className="min-w-0">
        <Card className="overflow-hidden">
          {embed && <LiteVideo embedUrl={embed} title={lesson.title} thumbnail={yt ? ytThumb(yt) : null} />}
          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge tone={lesson.type === "VIDEO" ? "sky" : "mint"}>{lesson.type === "VIDEO" ? t("lesson.video") : t("lesson.reading")}</Badge>
              <span>{lesson.moduleTitle}</span>
              <span className="inline-flex items-center gap-1"><ClockIcon className="size-4" /> {t("common.minutes", { n: lesson.durationMin })}</span>
              {lesson.done && <Badge tone="mint"><CheckIcon className="size-3" /> {t("status.done")}</Badge>}
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">{lesson.title}</h2>
            <div className="mt-6">
              <Markdown source={lesson.content || `*${t("lesson.noContent")}*`} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-soft px-6 py-4">
            {prev ? <LinkButton href={`/learn/${slug}/lessons/${prev.id}`} variant="ghost" size="sm"><ArrowLeftIcon className="size-4" /> {t("lesson.prev")}</LinkButton> : <span />}
            {enrollment && !lesson.done ? (
              <form action={completeLesson}>
                <input type="hidden" name="lessonId" value={lesson.id} />
                <SubmitButton pending={t("common.saving")}>
                  <CheckIcon className="size-4" /> {t("lesson.complete")}
                </SubmitButton>
              </form>
            ) : next ? (
              <LinkButton href={`/learn/${slug}/lessons/${next.id}`} size="sm">{t("lesson.next")} <ArrowRightIcon className="size-4" /></LinkButton>
            ) : (
              <LinkButton href={`/learn/${slug}`} size="sm" variant="secondary">{t("lesson.back")}</LinkButton>
            )}
          </div>
        </Card>
      </article>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-4 py-3">
            <div className="flex justify-between text-xs font-semibold text-muted"><span>{t("common.progress")}</span><span className="text-ink">{curriculum.pct}%</span></div>
            <Progress value={curriculum.pct} className="mt-2" />
          </div>
          <div className="max-h-[65vh] overflow-y-auto">
            {curriculum.modules.map((m) => (
              <div key={m.id}>
                <div className="sticky top-0 bg-card px-4 pt-3 pb-1 text-[11px] font-bold tracking-wider text-faint uppercase">{m.title}</div>
                <ul className="pb-2">
                  {m.lessons.map((l) => (
                    <li key={l.id}>
                      <Link href={`/learn/${slug}/lessons/${l.id}`} className={cn("flex items-center gap-2.5 px-4 py-2 text-sm", l.id === lesson.id ? "bg-mint-soft font-semibold text-mint-ink" : "text-muted hover:bg-soft hover:text-ink")}>
                        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", l.done ? "bg-mint text-on-mint" : "bg-soft")}>
                          {l.done ? <CheckIcon className="size-3" /> : l.type === "VIDEO" ? <PlayIcon className="size-2.5" /> : <DocIcon className="size-3" />}
                        </span>
                        <span className="truncate">{l.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  );
}
