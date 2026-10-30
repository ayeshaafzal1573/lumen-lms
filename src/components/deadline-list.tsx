import Link from "next/link";
import type { Deadline } from "@/lib/courses";
import type { Formatters, T } from "@/lib/i18n/server";
import { Badge, IconTile } from "@/components/ui";
import { CheckIcon, DocIcon } from "@/components/icons";

export function DeadlineList({ items, empty, staff, t, fmt }: { items: Deadline[]; empty: string; staff?: boolean; t: T; fmt: Formatters }) {
  if (items.length === 0) return <p className="px-5 py-8 text-center text-sm text-muted">{empty}</p>;
  const now = new Date();
  return (
    <ul className="divide-y divide-line">
      {items.map((d) => {
        const overdue = !staff && !d.done && d.dueAt < now;
        return (
          <li key={d.id}>
            <Link href={d.href} className="flex items-center gap-3 px-5 py-3 transition hover:bg-soft">
              <IconTile tone={d.kind === "quiz" ? "lilac" : "sky"} size="sm">
                {d.kind === "quiz" ? <CheckIcon className="size-4" /> : <DocIcon className="size-4" />}
              </IconTile>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{d.title}</div>
                <div className="truncate text-xs text-muted">
                  {d.courseTitle} · {fmt.dateTime(d.dueAt)}
                </div>
              </div>
              {!staff && d.done ? <Badge tone="mint">{t("status.done")}</Badge> : overdue ? <Badge tone="peach">{t("status.overdue")}</Badge> : <Badge tone="butter">{fmt.relative(d.dueAt)}</Badge>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
