import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import { Logo, MenuIcon } from "@/components/icons";
import { LanguageSwitcher, ThemeToggle } from "@/components/preferences";
import { LinkButton } from "@/components/ui";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, { t }] = await Promise.all([getCurrentUser(), getI18n()]);
  const links = [
    { href: "/#solutions", label: t("site.solutions") },
    { href: "/#features", label: t("site.features") },
    { href: "/#mobile", label: t("site.mobile") },
    { href: "/courses", label: t("nav.catalog") },
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-40 border-b border-line/60 bg-page/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link href="/">
            <Logo />
          </Link>
          <nav className="ms-6 hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:bg-soft hover:text-ink">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {user ? (
              <LinkButton href="/dashboard" size="sm" className="ms-1">
                {t("nav.dashboard")}
              </LinkButton>
            ) : (
              <>
                <Link href="/login" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-muted hover:text-ink sm:block">
                  {t("auth.signIn")}
                </Link>
                <LinkButton href="/register" size="sm" className="ms-1">
                  {t("site.getStarted")}
                </LinkButton>
              </>
            )}
            <details className="relative md:hidden">
              <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl text-muted hover:bg-soft" aria-label="Menu">
                <MenuIcon />
              </summary>
              <div className="absolute end-0 top-12 w-56 rounded-2xl border border-line bg-card p-2 shadow-float">
                {[...links, ...(user ? [] : [{ href: "/login", label: t("auth.signIn") }])].map((l) => (
                  <Link key={l.href} href={l.href} className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-soft">
                    {l.label}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="no-print border-t border-line bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-muted">{t("site.footerTagline")}</p>
          </div>
          {[
            { title: t("site.solutions"), items: [t("inst.SCHOOL"), t("inst.COLLEGE"), t("inst.UNIVERSITY")] },
            { title: t("site.product"), items: [t("site.features"), t("site.mobile"), t("nav.catalog")] },
            { title: t("site.tryIt"), items: [t("auth.demoStudent"), t("auth.demoTeacher"), t("auth.demoParent")] },
          ].map((col) => (
            <div key={col.title}>
              <div className="text-sm font-bold text-ink">{col.title}</div>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {col.items.map((i) => (
                  <li key={i}>
                    <Link href={col.title === t("site.tryIt") ? "/login" : "/#solutions"} className="hover:text-ink">
                      {i}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-line py-5 text-center text-xs text-faint">{t("site.footerBuilt")}</div>
      </footer>
    </div>
  );
}
