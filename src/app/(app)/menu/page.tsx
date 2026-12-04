import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { LanguageSwitcher, ThemeToggle } from "@/components/preferences";
import { Avatar, Card, IconTile, type Tone } from "@/components/ui";
import { AwardIcon, BookIcon, CalendarIcon, ChalkIcon, CompassIcon, LogoutIcon, SettingsIcon, ShieldIcon, SparkIcon, TableIcon, UserIcon, UsersIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Menu" };

/** "More" screen for the phone tab bar: every destination as a big, thumb-friendly tile. */
export default async function MenuPage() {
  const user = await requireUserPage();
  const { t } = await getI18n();
  const tiles: { href: string; label: MessageKey; icon: React.ReactNode; tone: Tone; show: boolean }[] = [
    { href: "/my-courses", label: "nav.myCourses", icon: <BookIcon />, tone: "mint", show: user.role === "STUDENT" },
    { href: "/mentor", label: "nav.mentor", icon: <SparkIcon />, tone: "lilac", show: true },
    { href: "/teach", label: "nav.teach", icon: <ChalkIcon />, tone: "mint", show: user.role === "INSTRUCTOR" || user.role === "ADMIN" },
    { href: "/timetable", label: "nav.timetable", icon: <TableIcon />, tone: "sky", show: user.role !== "PARENT" },
    { href: "/calendar", label: "nav.calendar", icon: <CalendarIcon />, tone: "butter", show: true },
    { href: "/courses", label: "nav.catalog", icon: <CompassIcon />, tone: "lilac", show: user.role !== "PARENT" },
    { href: "/certificates", label: "nav.certificates", icon: <AwardIcon />, tone: "butter", show: user.role === "STUDENT" },
    { href: "/admin", label: "nav.overview", icon: <ShieldIcon />, tone: "peach", show: user.role === "ADMIN" },
    { href: "/admin/users", label: "nav.users", icon: <UsersIcon />, tone: "sky", show: user.role === "ADMIN" },
    { href: "/admin/settings", label: "nav.institution", icon: <SettingsIcon />, tone: "lilac", show: user.role === "ADMIN" },
    { href: "/profile", label: "nav.profile", icon: <UserIcon />, tone: "mint", show: true },
  ];
  return (
    <div className="space-y-5">
      <Card className="flex items-center gap-4 p-5">
        <Avatar name={user.name} src={user.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-bold">{user.name}</div>
          <div className="truncate text-sm text-muted">{user.email}</div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles
          .filter((x) => x.show)
          .map((x) => (
            <Link key={x.href} href={x.href}>
              <Card className="flex flex-col items-start gap-3 p-4 transition hover:-translate-y-0.5">
                <IconTile tone={x.tone}>{x.icon}</IconTile>
                <span className="font-semibold">{t(x.label)}</span>
              </Card>
            </Link>
          ))}
      </div>
      <Card className="flex items-center justify-between p-3">
        <span className="ps-2 text-sm font-semibold text-muted">{t("menu.preferences")}</span>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </Card>
      <form action={logout}>
        <button className="flex w-full items-center justify-center gap-2 rounded-2xl bg-peach-soft py-3.5 font-semibold text-peach-ink">
          <LogoutIcon className="rtl:-scale-x-100" /> {t("nav.signOut")}
        </button>
      </form>
    </div>
  );
}
