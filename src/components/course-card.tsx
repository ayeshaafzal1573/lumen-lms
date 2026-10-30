import Link from "next/link";
import type { T } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { Avatar, Badge, Card, Cover, Progress } from "@/components/ui";

type CourseCardData = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  level: string;
  coverColor: string;
  coverImage?: string | null;
  code?: string | null;
  instructor: { name: string; avatarUrl?: string | null };
  _count?: { enrollments: number };
};

export function CourseCard({ course, href, progress, t }: { course: CourseCardData; href?: string; progress?: number; t: T }) {
  return (
    <Link href={href ?? `/courses/${course.slug}`} className="group block h-full">
      <Card className="flex h-full flex-col overflow-hidden transition duration-300 group-hover:-translate-y-1 group-hover:shadow-float">
        <div className="relative">
          <Cover color={course.coverColor} title={course.title} image={course.coverImage} className="h-40 transition duration-500 group-hover:scale-[1.03]" />
          <div className="absolute start-3 top-3 flex gap-1.5">
            {course.code && <span className="rounded-lg bg-card/90 px-2 py-1 text-xs font-bold text-ink backdrop-blur">{course.code}</span>}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="mint">{course.category}</Badge>
            <Badge tone="sky">{t(`level.${course.level}` as MessageKey)}</Badge>
          </div>
          <h3 className="mt-3 font-display text-lg leading-snug font-bold text-ink">{course.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted">{course.summary}</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={course.instructor.name} src={course.instructor.avatarUrl} size="sm" />
              <span className="truncate font-medium">{course.instructor.name}</span>
            </span>
            {course._count && <span className="shrink-0">{t("course.enrolledCount", { n: course._count.enrollments })}</span>}
          </div>
          {progress !== undefined && (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-xs text-muted">
                <span>{t("common.progress")}</span>
                <span className="font-bold text-ink">{progress}%</span>
              </div>
              <Progress value={progress} tone={progress === 100 ? "mint" : "sky"} />
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
}
