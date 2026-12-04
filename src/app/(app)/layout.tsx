import Link from "next/link";
import { logout } from "@/actions/auth";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { Avatar } from "@/components/ui";
import { BottomNav, SidebarNav, type NavItem } from "@/components/sidebar";
import { LanguageSwitcher, ThemeToggle } from "@/components/preferences";
import {
  AwardIcon,
  BellIcon,
  BookIcon,
  BuildingIcon,
  CalendarIcon,
  CapIcon,
  ChalkIcon,
  CompassIcon,
  GridIcon,
  HomeIcon,
  Logo,
  LogoutIcon,
  SchoolIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SparkIcon,
  TableIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUserPage();
  const { t, settings } = await getI18n();
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });

  const home: NavItem = { href: "/dashboard", label: t("nav.dashboard"), icon: <HomeIcon /> };
  const calendar: NavItem = { href: "/calendar", label: t("nav.calendar"), icon: <CalendarIcon /> };
  const timetable: NavItem = { href: "/timetable", label: t("nav.timetable"), icon: <TableIcon /> };
  const alerts: NavItem = { href: "/notifications", label: t("nav.notifications"), icon: <BellIcon />, badge: unread };
  const catalog: NavItem = { href: "/courses", label: t("nav.catalog"), icon: <CompassIcon /> };
  const myCourses: NavItem = { href: "/my-courses", label: t("nav.myCourses"), icon: <BookIcon /> };
  const mentor: NavItem = { href: "/mentor", label: t("nav.mentor"), icon: <SparkIcon /> };
  const rescue: NavItem = { href: "/rescue", label: t("nav.rescue"), icon: <SparkIcon /> };
  const teach: NavItem = { href: "/teach", label: t("nav.teach"), icon: <ChalkIcon /> };

  const main: NavItem[] =
    user.role === "PARENT"
      ? [home, mentor, calendar, alerts]
      : user.role === "STUDENT"
        ? [home, myCourses, mentor, rescue, timetable, calendar, catalog, alerts, { href: "/certificates", label: t("nav.certificates"), icon: <AwardIcon /> }]
        : [home, teach, mentor, rescue, timetable, calendar, catalog, alerts];

  const sections: { title?: string; items: NavItem[] }[] = [{ items: main }];
  if (user.role === "ADMIN") {
    sections.push({
      title: t("nav.adminSection"),
      items: [
        { href: "/admin", label: t("nav.overview"), icon: <ShieldIcon /> },
        { href: "/admin/users", label: t("nav.users"), icon: <UsersIcon /> },
        { href: "/admin/settings", label: t("nav.institution"), icon: <SettingsIcon /> },
      ],
    });
  }
  sections.push({ title: t("nav.account"), items: [{ href: "/profile", label: t("nav.profile"), icon: <UserIcon /> }] });

  const mobile: NavItem[] =
    user.role === "PARENT"
      ? [home, mentor, calendar, alerts, { href: "/profile", label: t("nav.profile"), icon: <UserIcon /> }]
      : user.role === "STUDENT"
        ? [home, myCourses, timetable, alerts, { href: "/menu", label: t("nav.more"), icon: <GridIcon /> }]
        : [home, teach, mentor, alerts, { href: "/menu", label: t("nav.more"), icon: <GridIcon /> }];

  const InstIcon = settings.institutionType === "SCHOOL" ? SchoolIcon : settings.institutionType === "COLLEGE" ? BuildingIcon : CapIcon;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="no-print sticky top-0 hidden h-screen w-68 shrink-0 flex-col border-e border-line bg-card px-4 py-5 lg:flex">
        <Link href="/dashboard" className="mb-6 px-2">
          <Logo />
        </Link>
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-butter-soft px-3 py-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-butter text-butter-ink">
            <InstIcon />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-ink">{settings.institutionName}</div>
            <div className="text-xs text-butter-ink">{t(`inst.${settings.institutionType}` as MessageKey)}</div>
          </div>
        </div>
        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          <SidebarNav sections={sections} />
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-soft p-3">
          <Avatar name={user.name} src={user.avatarUrl} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-ink">{user.name}</div>
            <div className="text-xs text-muted">{t(`role.${user.role}` as MessageKey)}</div>
          </div>
          <form action={logout}>
            <button className="rounded-lg p-2 text-muted hover:bg-card hover:text-ink" title={t("nav.signOut")} aria-label={t("nav.signOut")}>
              <LogoutIcon className="rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 border-b border-line bg-page/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-8">
            <Link href="/dashboard" className="lg:hidden">
              <Logo compact />
            </Link>
            <form action="/courses" className="relative ms-1 hidden max-w-sm flex-1 sm:block">
              <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <input
                name="q"
                placeholder={t("nav.search")}
                aria-label={t("nav.search")}
                className="h-10 w-full rounded-xl border border-line bg-card ps-10 pe-3 text-sm text-ink placeholder:text-faint focus:border-mint focus:ring-4 focus:ring-mint/25 focus:outline-none"
              />
            </form>
            <div className="ms-auto flex items-center gap-1">
              <LanguageSwitcher />
              <ThemeToggle />
              <Link href="/notifications" className="relative inline-flex size-10 items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-ink" aria-label={t("nav.notifications")}>
                <BellIcon />
                {unread > 0 && <span className="absolute end-2 top-2 flex size-4 items-center justify-center rounded-full bg-peach text-[9px] font-bold text-peach-ink">{unread}</span>}
              </Link>
              <Link href="/profile" className="ms-1 lg:hidden" aria-label={t("nav.profile")}>
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
              </Link>
            </div>
          </div>
        </header>
        <main className="px-4 pt-6 pb-28 sm:px-8 sm:pt-8 lg:pb-10">
          <div className="animate-rise mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <BottomNav items={mobile} />
    </div>
  );
}
