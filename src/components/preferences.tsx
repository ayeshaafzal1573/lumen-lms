"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";
import { LOCALES } from "@/lib/i18n/terms";
import { GlobeIcon, MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";

type Theme = "light" | "dark" | "system";

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/** Cycles light → dark → system. */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    try {
      setTheme((localStorage.getItem("theme") as Theme) || "system");
    } catch {}
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      try {
        if ((localStorage.getItem("theme") || "system") === "system") apply("system");
      } catch {}
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const next: Theme = theme === "light" ? "dark" : theme === "dark" ? "system" : "light";
  const label = { light: t("theme.light"), dark: t("theme.dark"), system: t("theme.system") }[theme];
  return (
    <button
      type="button"
      onClick={() => {
        setTheme(next);
        try {
          localStorage.setItem("theme", next);
        } catch {}
        apply(next);
      }}
      className={cn("inline-flex size-10 items-center justify-center rounded-xl text-muted transition hover:bg-soft hover:text-ink", className)}
      title={`${t("theme.label")}: ${label}`}
      aria-label={`${t("theme.label")}: ${label}`}
    >
      {theme === "light" ? <SunIcon /> : theme === "dark" ? <MoonIcon /> : <MonitorIcon />}
    </button>
  );
}

export function LanguageSwitcher({ className, compact }: { className?: string; compact?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const other = LOCALES.find((l) => l.code !== locale)!;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        document.cookie = `lang=${other.code};path=/;max-age=31536000;samesite=lax`;
        start(() => router.refresh());
      }}
      className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-muted transition hover:bg-soft hover:text-ink disabled:opacity-60", className)}
      title={t("lang.switch")}
      aria-label={t("lang.switch")}
    >
      <GlobeIcon />
      {!compact && <span className={other.code === "ur" ? "font-urdu" : undefined}>{other.label}</span>}
    </button>
  );
}
