import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import type { InstitutionType } from "@/generated/prisma/enums";
import { en, ur, type MessageKey } from "@/lib/i18n/dictionaries";
import { interpolate, termsFor, type Locale } from "@/lib/i18n/terms";

export const getSettings = cache(async () => {
  return (await prisma.setting.findUnique({ where: { id: "main" } })) ?? { id: "main", institutionName: "Lumen Academy", institutionType: "UNIVERSITY" as InstitutionType, updatedAt: new Date() };
});

const built = new Map<string, Record<MessageKey, string>>();

/** Dictionary with institution terminology already substituted (memoised per locale + type). */
export function buildMessages(locale: Locale, type: InstitutionType) {
  const key = `${locale}:${type}`;
  let messages = built.get(key);
  if (!messages) {
    const terms = termsFor(locale, type);
    const source = locale === "ur" ? ur : en;
    messages = Object.fromEntries(Object.entries(source).map(([k, v]) => [k, interpolate(v, terms)])) as Record<MessageKey, string>;
    built.set(key, messages);
  }
  return messages;
}

export type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function makeFormatters(locale: Locale) {
  const tag = locale === "ur" ? "ur-PK" : "en-US";
  const date = new Intl.DateTimeFormat(tag, { month: "short", day: "numeric", year: "numeric" });
  const dateTime = new Intl.DateTimeFormat(tag, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const weekday = new Intl.DateTimeFormat(tag, { weekday: "short", month: "short", day: "numeric" });
  const month = new Intl.DateTimeFormat(tag, { month: "long", year: "numeric" });
  const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
  return {
    date: (d: Date) => date.format(d),
    dateTime: (d: Date) => dateTime.format(d),
    weekday: (d: Date) => weekday.format(d),
    month: (d: Date) => month.format(d),
    relative(d: Date, now = new Date()) {
      const diff = d.getTime() - now.getTime();
      const abs = Math.abs(diff);
      for (const [unit, ms] of [["day", 86_400_000], ["hour", 3_600_000], ["minute", 60_000]] as const) {
        if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
      }
      return rtf.format(0, "minute");
    },
  };
}
export type Formatters = ReturnType<typeof makeFormatters>;

export const getI18n = cache(async () => {
  const jar = await cookies();
  const locale: Locale = jar.get("lang")?.value === "ur" ? "ur" : "en";
  const settings = await getSettings();
  const messages = buildMessages(locale, settings.institutionType);
  const t: T = (key, vars) => (vars ? interpolate(messages[key] ?? key, vars) : (messages[key] ?? key));
  return { locale, dir: locale === "ur" ? ("rtl" as const) : ("ltr" as const), messages, t, fmt: makeFormatters(locale), settings };
});
