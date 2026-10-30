import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/lib/auth/user";
import { getChildren, getDeadlines } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { DeadlineList } from "@/components/deadline-list";
import { Card, CardHeader, LinkButton, PageHeader } from "@/components/ui";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { m } = await searchParams;
  const today = new Date();
  const [y, mo] = m && /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) : [today.getFullYear(), today.getMonth() + 1];
  const first = new Date(y!, mo! - 1, 1);
  const last = new Date(y!, mo!, 0, 23, 59, 59);
  const child = user.role === "PARENT" ? (await getChildren(user.id))[0] : undefined;
  const items = await getDeadlines(user, { from: first, to: last, subjectId: child?.id });

  // Monday-first grid padded to whole weeks.
  const lead = (first.getDay() + 6) % 7;
  const days = last.getDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= days ? day : null;
  });
  const byDay = new Map<number, typeof items>();
  for (const it of items) byDay.set(it.dueAt.getDate(), [...(byDay.get(it.dueAt.getDate()) ?? []), it]);

  const shift = (delta: number) => {
    const d = new Date(y!, mo! - 1 + delta, 1);
    return `/calendar?m=${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const isThisMonth = today.getFullYear() === y && today.getMonth() + 1 === mo;
  const staff = user.role === "INSTRUCTOR" || user.role === "ADMIN";
  const weekdays = t("days.short").split(",");

  return (
    <>
      <PageHeader
        title={t("nav.calendar")}
        description={t("cal.subtitle")}
        actions={
          <>
            <LinkButton href={shift(-1)} variant="secondary" size="sm" aria-label={t("cal.prev")}><ArrowLeftIcon className="size-4" /></LinkButton>
            <LinkButton href="/calendar" variant="secondary" size="sm">{t("tt.today")}</LinkButton>
            <LinkButton href={shift(1)} variant="secondary" size="sm" aria-label={t("cal.next")}><ArrowRightIcon className="size-4" /></LinkButton>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <span className="font-display text-lg font-bold">{fmt.month(first)}</span>
            <span className="flex gap-3 text-xs text-muted">
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-sky" />{t("cal.assignment")}</span>
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-lilac" />{t("cal.quiz")}</span>
            </span>
          </div>
          <div className="grid grid-cols-7 border-b border-line bg-soft text-center text-xs font-bold text-muted">
            {weekdays.map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              const list = day ? (byDay.get(day) ?? []) : [];
              const isToday = isThisMonth && day === today.getDate();
              return (
                <div key={i} className={cn("min-h-20 border-e border-b border-line p-1.5 sm:min-h-28", !day && "bg-soft/50")}>
                  {day && (
                    <>
                      <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold", isToday ? "bg-mint text-on-mint" : "text-muted")}>{day}</span>
                      <div className="mt-1 space-y-1">
                        {list.map((d) => (
                          <Link
                            key={d.id}
                            href={d.href}
                            title={`${d.title} — ${d.courseTitle}`}
                            className={cn(
                              "block truncate rounded-lg px-1.5 py-0.5 text-[11px] font-semibold",
                              !staff && d.done ? "bg-mint-soft text-mint-ink line-through" : !staff && d.dueAt < today ? "bg-peach-soft text-peach-ink" : d.kind === "quiz" ? "bg-lilac-soft text-lilac-ink" : "bg-sky-soft text-sky-ink",
                            )}
                          >
                            {d.title}
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
        <Card className="self-start">
          <CardHeader title={t("cal.thisMonth")} subtitle={t("cal.count", { n: items.length })} />
          <DeadlineList items={items} empty={t("cal.empty")} staff={staff} t={t} fmt={fmt} />
        </Card>
      </div>
    </>
  );
}
