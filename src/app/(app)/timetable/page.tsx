import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/user";
import { getTimetable } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn, weekdayIndex } from "@/lib/utils";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { MapPinIcon, TableIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Timetable" };

const TONES: Record<string, string> = {
  mint: "bg-mint-soft text-mint-ink border-mint",
  butter: "bg-butter-soft text-butter-ink border-butter",
  sky: "bg-sky-soft text-sky-ink border-sky",
  lilac: "bg-lilac-soft text-lilac-ink border-lilac",
  peach: "bg-peach-soft text-peach-ink border-peach",
};

export default async function TimetablePage() {
  const user = await requireUserPage();
  const { t } = await getI18n();
  const slots = await getTimetable(user);
  const days = t("days.long").split(",");
  const today = weekdayIndex(new Date());
  const activeDays = [0, 1, 2, 3, 4, ...(slots.some((s) => s.day >= 5) ? [5, 6] : [])];

  return (
    <>
      <PageHeader title={t("nav.timetable")} description={t("tt.subtitle")} />
      {slots.length === 0 ? (
        <EmptyState
          icon={<TableIcon />}
          title={t("tt.empty")}
          description={user.role === "STUDENT" ? t("tt.emptyStudent") : t("tt.emptyTeacher")}
          action={user.role === "STUDENT" ? <LinkButton href="/courses">{t("hero.browse")}</LinkButton> : <LinkButton href="/teach">{t("nav.teach")}</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {activeDays.map((d) => {
            const list = slots.filter((s) => s.day === d);
            return (
              <section key={d} className={cn("rounded-2xl border p-3", d === today ? "border-mint bg-mint-soft/40" : "border-line bg-card")}>
                <h2 className="mb-3 flex items-center justify-between px-1 font-display font-bold">
                  {days[d]}
                  {d === today && <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-bold text-on-mint">{t("tt.today")}</span>}
                </h2>
                <div className="space-y-2">
                  {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-faint">{t("tt.free")}</p>}
                  {list.map((s) => (
                    <Link key={s.id} href={`/learn/${s.course.slug}`} className={cn("block rounded-xl border-s-4 p-3 transition hover:-translate-y-0.5 hover:shadow-card", TONES[s.course.coverColor] ?? TONES.mint)}>
                      <div className="text-xs font-bold opacity-80" dir="ltr">{s.start} – {s.end}</div>
                      <div className="mt-0.5 text-sm leading-snug font-bold text-ink">{s.course.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs opacity-80">
                        {s.course.code && <span>{s.course.code}</span>}
                        {s.room && <span className="flex items-center gap-0.5"><MapPinIcon className="size-3" />{s.room}</span>}
                      </div>
                      <div className="mt-1 truncate text-xs opacity-70">{s.course.instructor.name}</div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
