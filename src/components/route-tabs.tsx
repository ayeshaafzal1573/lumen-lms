"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";

/** Tabs whose active item is the longest href matching the current path. */
export function RouteTabs({ items }: { items: { href: string; label: string; count?: number }[] }) {
  const pathname = usePathname();
  const active = items
    .filter((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return <Tabs items={items} active={active ?? ""} />;
}
