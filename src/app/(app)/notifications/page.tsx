import type { Metadata } from "next";
import { markAllNotificationsRead, openNotification } from "@/actions/learn";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { Button, Card, EmptyState, IconTile, PageHeader, type Tone } from "@/components/ui";
import { AlertIcon, AwardIcon, BellIcon, ChatIcon, CheckIcon, ClipboardIcon, DocIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Notifications" };

/** Picks an icon and colour from the notification's destination. */
function look(href: string | null, title: string): [React.ReactNode, Tone] {
  if (title.toLowerCase().includes("absen")) return [<ClipboardIcon key="i" className="size-4" />, "peach"];
  if (href?.includes("/discussions")) return [<ChatIcon key="i" className="size-4" />, "sky"];
  if (href?.includes("/quizzes")) return [<CheckIcon key="i" className="size-4" />, "lilac"];
  if (href?.includes("/assignments")) return [<DocIcon key="i" className="size-4" />, "mint"];
  if (href?.includes("certificates")) return [<AwardIcon key="i" className="size-4" />, "butter"];
  if (href?.includes("/students")) return [<AlertIcon key="i" className="size-4" />, "peach"];
  return [<BellIcon key="i" className="size-4" />, "butter"];
}

export default async function NotificationsPage() {
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <>
      <PageHeader
        title={t("nav.notifications")}
        description={unread ? t("notif.unread", { n: unread }) : t("notif.caughtUp")}
        actions={
          unread > 0 && (
            <form action={markAllNotificationsRead}>
              <Button variant="secondary" size="sm">{t("notif.markAll")}</Button>
            </form>
          )
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={<BellIcon />} title={t("notif.empty")} description={t("notif.emptyHint")} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const [icon, tone] = look(n.href, n.title);
              return (
                <li key={n.id}>
                  <form action={openNotification}>
                    <input type="hidden" name="id" value={n.id} />
                    <button className={cn("flex w-full items-start gap-3 px-5 py-4 text-start transition hover:bg-soft", !n.readAt && "bg-mint-soft/40")}>
                      <IconTile tone={tone} size="sm">{icon}</IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-bold">
                          {n.title}
                          {!n.readAt && <span className="size-2 rounded-full bg-mint" />}
                        </span>
                        <span className="block text-sm text-muted">{n.body}</span>
                      </span>
                      <span className="shrink-0 text-xs text-faint">{fmt.relative(n.createdAt)}</span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
