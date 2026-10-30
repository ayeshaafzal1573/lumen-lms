import Link from "next/link";
import { setCourseStatus } from "@/actions/teach";
import { requireUserPage } from "@/lib/auth/user";
import { requireManagedCoursePage } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { RouteTabs } from "@/components/route-tabs";
import { Badge, Button, Cover, LinkButton } from "@/components/ui";
import { ArrowLeftIcon } from "@/components/icons";

export default async function TeachCourseLayout({ children, params }: { children: React.ReactNode; params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  const course = await requireManagedCoursePage(courseId, user);
  const base = `/teach/${courseId}`;
  const nextStatus = course.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";

  return (
    <div>
      <Link href="/teach" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeftIcon className="size-4" /> {t("nav.teach")}</Link>
      <div className="mt-3 mb-5 flex flex-wrap items-center gap-4">
        <Cover color={course.coverColor} title={course.title} image={course.coverImage} className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {course.code && <Badge tone="lilac">{course.code}</Badge>}
            <Badge tone={course.status === "PUBLISHED" ? "mint" : course.status === "DRAFT" ? "butter" : "neutral"}>{t(`status.${course.status}` as MessageKey)}</Badge>
          </div>
          <h1 className="mt-1 truncate font-display text-2xl font-extrabold">{course.title}</h1>
        </div>
        <div className="flex gap-2">
          <LinkButton href={`/learn/${course.slug}`} variant="secondary" size="sm">{t("teach.preview")}</LinkButton>
          <form action={setCourseStatus}>
            <input type="hidden" name="courseId" value={course.id} />
            <input type="hidden" name="status" value={nextStatus} />
            <Button size="sm" variant={nextStatus === "PUBLISHED" ? "primary" : "secondary"}>{nextStatus === "PUBLISHED" ? t("teach.publish") : t("teach.unpublish")}</Button>
          </form>
        </div>
      </div>
      <div className="mb-6">
        <RouteTabs
          items={[
            { href: base, label: t("teach.curriculum") },
            { href: `${base}/assignments`, label: t("learn.assignments") },
            { href: `${base}/quizzes`, label: t("learn.quizzes") },
            { href: `${base}/attendance`, label: t("mock.attendance") },
            { href: `${base}/students`, label: t("dash.students") },
            { href: `${base}/gradebook`, label: t("teach.gradebook") },
            { href: `${base}/settings`, label: t("teach.settings") },
          ]}
        />
      </div>
      {children}
    </div>
  );
}
