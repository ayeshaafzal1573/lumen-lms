import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { Badge, Card, Cover, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { ChalkIcon, PlusIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Teaching studio" };

export default async function TeachPage() {
  const user = await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t, fmt } = await getI18n();
  const courses = await prisma.course.findMany({
    where: user.role === "ADMIN" ? {} : { instructorId: user.id },
    include: { instructor: { select: { name: true } }, _count: { select: { enrollments: true, modules: true, assignments: true, quizzes: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <>
      <PageHeader title={t("nav.teach")} description={t("teach.subtitle")} actions={<LinkButton href="/teach/new"><PlusIcon className="size-4" /> {t("teach.newCourse")}</LinkButton>} />
      {courses.length === 0 ? (
        <EmptyState icon={<ChalkIcon />} title={t("teach.empty")} description={t("teach.emptyHint")} action={<LinkButton href="/teach/new">{t("teach.createFirst")}</LinkButton>} />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <Link key={c.id} href={`/teach/${c.id}`} className="group">
              <Card className="h-full overflow-hidden transition group-hover:-translate-y-1 group-hover:shadow-float">
                <div className="relative">
                  <Cover color={c.coverColor} title={c.title} image={c.coverImage} className="h-32" />
                  <span className="absolute start-3 top-3"><Badge tone={c.status === "PUBLISHED" ? "mint" : c.status === "DRAFT" ? "butter" : "neutral"}>{t(`status.${c.status}` as MessageKey)}</Badge></span>
                </div>
                <div className="p-5">
                  <div className="text-xs text-faint">{c.code && `${c.code} · `}{t("teach.updated", { date: fmt.date(c.updatedAt) })}</div>
                  <h3 className="mt-1 font-display font-bold group-hover:text-mint-ink">{c.title}</h3>
                  {user.role === "ADMIN" && <p className="text-xs text-muted">{c.instructor.name}</p>}
                  <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px] text-muted">
                    {(
                      [
                        ["dash.students", c._count.enrollments, "bg-mint-soft"],
                        ["teach.modules", c._count.modules, "bg-sky-soft"],
                        ["learn.assignments", c._count.assignments, "bg-butter-soft"],
                        ["learn.quizzes", c._count.quizzes, "bg-lilac-soft"],
                      ] as [MessageKey, number, string][]
                    ).map(([l, v, bg]) => (
                      <div key={l} className={`rounded-xl py-2 ${bg}`}>
                        <div className="text-base font-extrabold text-ink">{v}</div>
                        <div className="truncate px-1">{t(l)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
