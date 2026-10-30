"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { interpolate, type Locale } from "@/lib/i18n/terms";

const Ctx = createContext<{ locale: Locale; messages: Record<string, string> }>({ locale: "en", messages: {} });

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Record<string, string>; children: ReactNode }) {
  return <Ctx.Provider value={{ locale, messages }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const { locale, messages } = useContext(Ctx);
  const t = (key: MessageKey, vars?: Record<string, string | number>) => {
    const s = messages[key] ?? key;
    return vars ? interpolate(s, vars) : s;
  };
  return { locale, t };
}
