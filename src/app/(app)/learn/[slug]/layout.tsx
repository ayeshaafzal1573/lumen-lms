import Link from "next/link";
import { requireUserPage } from "@/lib/auth/user";
import { getCurriculum, requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { RouteTabs } from "@/components/route-tabs";
import { Avatar, Badge, Cover, LinkButton, Ring } from "@/components/ui";
import { SettingsIcon } from "@/components/icons";

export default async function CourseLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t } = await getI18n();
  const { course, canManage, enrollment } = await requireCourseView(slug, user);
  const curriculum = await getCurriculum(course.id, user.id);
  const base = `/learn/${slug}`;

  return (
    <div>
      <div className="mb-6 overflow-hidden rounded-3xl border border-line bg-card shadow-card">
        <div className="relative">
          <Cover color={course.coverColor} title={course.title} image={course.coverImage} className="h-32 sm:h-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4">
            <div className="min-w-0 text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
                {course.code && <span className="rounded-md bg-white/20 px-1.5 py-0.5 backdrop-blur">{course.code}</span>}
                <Link href={`/courses/${slug}`} className="hover:underline">{course.category}</Link>
                {course.term && <span>· {course.term}</span>}
              </div>
              <h1 className="mt-1 truncate font-display text-xl font-extrabold sm:text-3xl">{course.title}</h1>
            </div>
            {enrollment && (
              <div className="hidden shrink-0 rounded-2xl bg-card/90 p-1.5 backdrop-blur sm:block">
                <Ring value={curriculum.pct} size={56} />
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-2 text-sm">
            <Avatar name={course.instructor.name} src={course.instructor.avatarUrl} size="sm" />
            <span className="font-semibold">{course.instructor.name}</span>
            {course.status !== "PUBLISHED" && <Badge tone="butter">{t(`status.${course.status}` as MessageKey)}</Badge>}
            {enrollment && <span className="text-muted sm:hidden">· {curriculum.pct}%</span>}
          </div>
          {canManage && (
            <LinkButton href={`/teach/${course.id}`} variant="secondary" size="sm">
              <SettingsIcon className="size-4" /> {t("learn.manage")}
            </LinkButton>
          )}
        </div>
        <div className="px-3 pb-3">
          <RouteTabs
            items={[
              { href: base, label: t("learn.content") },
              { href: `${base}/assignments`, label: t("learn.assignments") },
              { href: `${base}/quizzes`, label: t("learn.quizzes") },
              { href: `${base}/announcements`, label: t("nav.announcements") },
              { href: `${base}/discussions`, label: t("learn.discussions") },
              ...(enrollment ? [{ href: `${base}/attendance`, label: t("mock.attendance") }, { href: `${base}/grades`, label: t("learn.myGrades") }] : []),
              ...(canManage ? [{ href: `/teach/${course.id}/gradebook`, label: `${t("teach.gradebook")} ↗` }] : []),
            ]}
          />
        </div>
      </div>
      {children}
    </div>
  );
}
