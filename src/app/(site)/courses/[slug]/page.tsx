import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { enroll } from "@/actions/learn";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { toEmbedUrl } from "@/lib/utils";
import { siteUrl } from "@/lib/site-url";
import { Markdown } from "@/components/markdown";
import { SubmitButton } from "@/components/form";
import { LiteVideo } from "@/components/video";
import { Avatar, Badge, Card, Cover, IconTile, LinkButton } from "@/components/ui";
import { AwardIcon, CheckIcon, ClockIcon, DocIcon, MapPinIcon, PlayIcon, TableIcon, UsersIcon } from "@/components/icons";

async function load(slug: string) {
  return prisma.course.findUnique({
    where: { slug },
    include: {
      instructor: { select: { name: true, bio: true, avatarUrl: true } },
      modules: { orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } },
      schedule: { orderBy: [{ day: "asc" }, { start: "asc" }] },
      _count: { select: { enrollments: true, assignments: true, quizzes: true } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const course = await load((await params).slug);
  if (!course) return {};
  return {
    title: course.title,
    description: course.summary,
    alternates: { canonical: `/courses/${course.slug}` },
    robots: course.status === "PUBLISHED" ? undefined : { index: false },
    openGraph: { title: course.title, description: course.summary, url: `/courses/${course.slug}`, images: course.coverImage ? [course.coverImage] : undefined },
  };
}

function ytId(url: string | null) {
  const m = url && /(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(url);
  return m ? m[1] : null;
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [course, user, { t }] = await Promise.all([load(slug), getCurrentUser(), getI18n()]);
  if (!course) notFound();
  const canManage = user && (user.role === "ADMIN" || user.id === course.instructorId);
  if (course.status !== "PUBLISHED" && !canManage) notFound();

  const enrolled = user && (await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }));
  const lessons = course.modules.flatMap((m) => m.lessons);
  const minutes = lessons.reduce((sum, l) => sum + l.durationMin, 0);
  const preview = lessons.find((l) => l.type === "VIDEO" && toEmbedUrl(l.videoUrl));
  const previewId = preview ? ytId(preview.videoUrl) : null;
  const days = t("days.short").split(",");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary,
    url: siteUrl(`/courses/${course.slug}`),
    ...(course.code ? { courseCode: course.code } : {}),
    image: course.coverImage || undefined,
    educationalLevel: course.level,
    provider: { "@type": "Organization", name: "Lumen", sameAs: siteUrl("/") },
    instructor: { "@type": "Person", name: course.instructor.name },
    offers: { "@type": "Offer", category: "Free", price: 0, priceCurrency: "USD" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: `PT${Math.max(1, Math.round(minutes / 60))}H` },
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative">
        <Cover color={course.coverColor} title={course.title} image={course.coverImage} className="h-64 sm:h-80" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-page via-page/40 to-transparent" />
      </section>
      <div className="relative mx-auto -mt-32 grid max-w-6xl gap-8 px-4 pb-16 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            {course.code && <Badge tone="lilac">{course.code}</Badge>}
            <Badge tone="mint">{course.category}</Badge>
            <Badge tone="sky">{t(`level.${course.level}` as MessageKey)}</Badge>
            {course.term && <Badge tone="butter">{course.term}</Badge>}
            {course.status !== "PUBLISHED" && <Badge tone="peach">{t(`status.${course.status}` as MessageKey)}</Badge>}
          </div>
          <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold sm:text-5xl">{course.title}</h1>
          <p className="mt-4 text-lg text-muted">{course.summary}</p>

          {previewId && preview && (
            <LiteVideo embedUrl={toEmbedUrl(preview.videoUrl)!} thumbnail={`https://i.ytimg.com/vi/${previewId}/hqdefault.jpg`} title={preview.title} className="mt-8 rounded-3xl shadow-float" />
          )}

          <h2 className="mt-12 mb-3 font-display text-2xl font-bold">{t("course.about")}</h2>
          <Markdown source={course.description} />

          <h2 className="mt-12 mb-4 font-display text-2xl font-bold">{t("course.syllabus")}</h2>
          <div className="space-y-3">
            {course.modules.map((m, i) => (
              <details key={m.id} open={i === 0} className="group rounded-2xl border border-line bg-card shadow-card">
                <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-mint-soft text-sm font-bold text-mint-ink">{i + 1}</span>
                  <span className="flex-1 font-bold">{m.title}</span>
                  <span className="text-xs text-muted">{t("course.lessonsCount", { n: m.lessons.length })}</span>
                  <span className="text-muted transition group-open:rotate-180">▾</span>
                </summary>
                <ul className="border-t border-line">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                      {l.type === "VIDEO" ? <PlayIcon className="size-4 text-sky-ink" /> : <DocIcon className="size-4 text-mint-ink" />}
                      <span className="flex-1">{l.title}</span>
                      <span className="text-xs text-faint">{t("common.minutes", { n: l.durationMin })}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <ul className="space-y-3.5 text-sm">
              {[
                [<DocIcon key="d" className="size-4" />, "mint", t("course.factLessons", { lessons: lessons.length, modules: course.modules.length })],
                [<ClockIcon key="c" className="size-4" />, "sky", t("course.factHours", { n: Math.max(1, Math.round(minutes / 60)) })],
                [<CheckIcon key="k" className="size-4" />, "lilac", t("course.factWork", { a: course._count.assignments, q: course._count.quizzes })],
                [<UsersIcon key="u" className="size-4" />, "butter", t("course.enrolledCount", { n: course._count.enrollments })],
                [<AwardIcon key="a" className="size-4" />, "peach", t("course.factCert")],
              ].map(([icon, tone, text], i) => (
                <li key={i} className="flex items-center gap-3">
                  <IconTile tone={tone as "mint"} size="sm">{icon}</IconTile>
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              {enrolled || canManage ? (
                <LinkButton href={`/learn/${course.slug}`} className="w-full" size="lg">
                  {canManage && !enrolled ? t("course.open") : t("course.continue")}
                </LinkButton>
              ) : user && user.role !== "PARENT" ? (
                <form action={enroll}>
                  <input type="hidden" name="courseId" value={course.id} />
                  <SubmitButton className="w-full" size="lg" pending={t("course.enrolling")}>{t("course.enroll")}</SubmitButton>
                </form>
              ) : !user ? (
                <LinkButton href={`/login?next=/courses/${course.slug}`} className="w-full" size="lg">
                  {t("course.signInToEnroll")}
                </LinkButton>
              ) : null}
            </div>
          </Card>

          {course.schedule.length > 0 && (
            <Card className="p-6">
              <div className="mb-3 flex items-center gap-2 font-bold"><TableIcon className="size-4 text-sky-ink" /> {t("course.classTimes")}</div>
              <ul className="space-y-2 text-sm">
                {course.schedule.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2">
                    <span className="font-semibold">{days[s.day]}</span>
                    <span className="text-muted" dir="ltr">{s.start}–{s.end}</span>
                    {s.room && <span className="flex items-center gap-1 text-xs text-muted"><MapPinIcon className="size-3.5" />{s.room}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="p-6">
            <div className="text-xs font-bold tracking-wider text-faint uppercase">{t("role.INSTRUCTOR")}</div>
            <div className="mt-3 flex items-center gap-3">
              {course.instructor.avatarUrl ? (
                <Image src={course.instructor.avatarUrl} alt="" width={56} height={56} className="size-14 rounded-2xl object-cover" />
              ) : (
                <Avatar name={course.instructor.name} size="lg" />
              )}
              <div className="font-bold">{course.instructor.name}</div>
            </div>
            {course.instructor.bio && <p className="mt-3 text-sm text-muted">{course.instructor.bio}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
