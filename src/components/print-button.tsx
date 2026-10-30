"use client";

import { buttonClass } from "@/components/ui";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass({ size: "sm", variant: "secondary" })}>
      {label}
    </button>
  );
}
