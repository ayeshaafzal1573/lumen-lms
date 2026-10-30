"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: ReactNode; badge?: number };

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && href !== "/admin" && pathname.startsWith(`${href}/`));
}

export function SidebarNav({ sections }: { sections: { title?: string; items: NavItem[] }[] }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-6">
      {sections.map((section, i) => (
        <div key={i}>
          {section.title && <div className="mb-2 px-3 text-[11px] font-bold tracking-wider text-faint uppercase">{section.title}</div>}
          <ul className="space-y-1">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                      active ? "bg-mint-soft text-mint-ink" : "text-muted hover:bg-soft hover:text-ink",
                    )}
                  >
                    {item.icon}
                    <span className="flex-1 truncate">{item.label}</span>
                    {!!item.badge && <span className="rounded-full bg-peach px-1.5 py-0.5 text-[10px] font-bold text-peach-ink">{item.badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** App-style bottom tab bar for phones. */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", active ? "text-mint-ink" : "text-muted")}>
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition", active && "bg-mint-soft")}>{item.icon}</span>
                <span className="max-w-full truncate px-1">{item.label}</span>
                {!!item.badge && <span className="absolute top-1 start-1/2 ms-2 size-2 rounded-full bg-peach" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
