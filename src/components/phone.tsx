import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A CSS-drawn phone frame used to show the app's mobile screens on marketing pages. */
export function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative w-[240px] shrink-0 rounded-[2.6rem] bg-[#1d2a33] p-2.5 shadow-float ring-1 ring-black/10", className)}>
      <div className="absolute top-24 -start-[3px] h-10 w-[3px] rounded-s bg-[#1d2a33]" />
      <div className="absolute top-20 -end-[3px] h-14 w-[3px] rounded-e bg-[#1d2a33]" />
      <div className="relative h-[480px] overflow-hidden rounded-[2.1rem] bg-page">
        <div className="absolute top-2 left-1/2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#1d2a33]" />
        <div className="flex items-center justify-between px-6 pt-2.5 pb-1 text-[10px] font-bold text-ink">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-3 rounded-sm bg-ink/70" />
            <span className="h-2 w-4 rounded-sm border border-ink/70" />
          </span>
        </div>
        <div className="h-full overflow-hidden px-3 pt-3 text-ink">{children}</div>
      </div>
    </div>
  );
}
