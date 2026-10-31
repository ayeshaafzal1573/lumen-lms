import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";
import { CATEGORIES, cn } from "@/lib/utils";
import { CourseCard } from "@/components/course-card";
import { EmptyState } from "@/components/ui";
import { SearchIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Course catalog", description: "Browse published courses — enrollment is free and instant.", alternates: { canonical: "/courses" } };

export default async function Catalog({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = "", category = "" } = await searchParams;
  const { t } = await getI18n();
  const courses = await prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      ...(category ? { category } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { summary: { contains: q } }, { category: { contains: q } }, { code: { contains: q } }] } : {}),
    },
    include: { instructor: { select: { name: true, avatarUrl: true } }, _count: { select: { enrollments: true } } },
    orderBy: { createdAt: "desc" },
  });

  const chip = (value: string, label: string) => (
    <Link
      key={label}
      href={{ pathname: "/courses", query: { ...(q ? { q } : {}), ...(value ? { category: value } : {}) } }}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition",
        category === value ? "bg-ink text-page" : "bg-card text-muted ring-1 ring-line hover:text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -top-20 end-0 size-96 rounded-full bg-sky/30 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-4 py-12">
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{t("catalog.title")}</h1>
        <p className="mt-2 text-muted">{t("catalog.subtitle")}</p>

        <form className="relative mt-6 max-w-xl" action="/courses">
          {category && <input type="hidden" name="category" value={category} />}
          <SearchIcon className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-faint" />
          <input
            name="q"
            defaultValue={q}
            placeholder={t("catalog.search")}
            aria-label={t("catalog.search")}
            className="h-13 w-full rounded-2xl border border-line bg-card ps-12 pe-4 text-ink shadow-card placeholder:text-faint focus:border-mint focus:ring-4 focus:ring-mint/25 focus:outline-none"
          />
        </form>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
          {chip("", t("common.all"))}
          {CATEGORIES.map((c) => chip(c, c))}
        </div>

        <div className="mt-8">
          {courses.length === 0 ? (
            <EmptyState title={t("catalog.empty")} description={t("catalog.emptyHint")} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c) => (
                <CourseCard key={c.id} course={c} t={t} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
