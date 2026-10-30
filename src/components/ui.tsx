import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn, coverClass, initials } from "@/lib/utils";

// ── Buttons ─────────────────────────────────────────────────────────

const buttonVariants = {
  primary: "bg-mint text-on-mint hover:brightness-95 shadow-card",
  dark: "bg-ink text-page hover:opacity-90 shadow-card",
  secondary: "bg-card text-ink ring-1 ring-line hover:bg-soft",
  ghost: "text-muted hover:bg-soft hover:text-ink",
  danger: "bg-card text-peach-ink ring-1 ring-peach/60 hover:bg-peach-soft",
};
const buttonSizes = { sm: "h-9 px-3 text-xs", md: "h-11 px-4 text-sm", lg: "h-12 px-6 text-base" };

export type ButtonStyle = { variant?: keyof typeof buttonVariants; size?: keyof typeof buttonSizes };

export function buttonClass({ variant = "primary", size = "md" }: ButtonStyle = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    buttonVariants[variant],
    buttonSizes[size],
  );
}

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & ButtonStyle) {
  return <button className={cn(buttonClass({ variant, size }), className)} {...props} />;
}

export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={cn(buttonClass({ variant, size }), className)} {...props} />;
}

// ── Surfaces ────────────────────────────────────────────────────────

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-line bg-card shadow-card", className)} {...props} />;
}

export function CardHeader({ title, action, subtitle, icon }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="mt-0.5">{icon}</span>}
        <div className="min-w-0">
          <h2 className="font-display font-bold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export type Tone = "neutral" | "mint" | "butter" | "sky" | "lilac" | "peach";

const toneSoft: Record<Tone, string> = {
  neutral: "bg-soft text-muted",
  mint: "bg-mint-soft text-mint-ink",
  butter: "bg-butter-soft text-butter-ink",
  sky: "bg-sky-soft text-sky-ink",
  lilac: "bg-lilac-soft text-lilac-ink",
  peach: "bg-peach-soft text-peach-ink",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", toneSoft[tone], className)}>
      {children}
    </span>
  );
}

/** A rounded square with a soft pastel background, for icons in cards and lists. */
export function IconTile({ tone = "mint", children, size = "md" }: { tone?: Tone; children: ReactNode; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-xl", toneSoft[tone], size === "sm" ? "size-8" : size === "lg" ? "size-12" : "size-10")}>
      {children}
    </span>
  );
}

export function Progress({ value, className, tone = "mint" }: { value: number; className?: string; tone?: "mint" | "sky" | "butter" | "peach" }) {
  const bar = { mint: "bg-mint", sky: "bg-sky", butter: "bg-butter", peach: "bg-peach" }[tone];
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-soft", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/** Circular progress for headline numbers. */
export function Ring({ value, size = 64, tone = "mint", label }: { value: number; size?: number; tone?: "mint" | "sky" | "butter" | "peach"; label?: ReactNode }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--soft)" strokeWidth="7" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={`var(--${tone})`} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, value)) / 100} />
      </svg>
      <span className="relative text-sm font-bold text-ink">{label ?? `${value}%`}</span>
    </span>
  );
}

export function Avatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const px = { sm: 28, md: 36, lg: 56, xl: 88 }[size];
  const cls = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ring-2 ring-card",
    { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-14 text-lg", xl: "size-22 text-2xl" }[size],
    className,
  );
  if (src) return <Image src={src} alt="" width={px} height={px} className={cn(cls, "object-cover")} />;
  const tones = ["bg-mint-soft text-mint-ink", "bg-butter-soft text-butter-ink", "bg-sky-soft text-sky-ink", "bg-lilac-soft text-lilac-ink", "bg-peach-soft text-peach-ink"];
  const idx = [...name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % tones.length;
  return (
    <span aria-hidden className={cn(cls, tones[idx])}>
      {initials(name)}
    </span>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-sm font-semibold text-mint-ink">{eyebrow}</div>}
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "mint" }: { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted">{label}</span>
        {icon && <IconTile tone={tone} size="sm">{icon}</IconTile>}
      </div>
      <div className="mt-3 font-display text-3xl font-extrabold text-ink">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </Card>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-card px-6 py-14 text-center">
      <div className="mx-auto mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-mint-soft text-mint-ink">{icon ?? <SparkleDot />}</div>
      <p className="font-display font-bold text-ink">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function SparkleDot() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
      <path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z" />
    </svg>
  );
}

/** Course artwork: the course photo when there is one, otherwise a pastel pattern. */
export function Cover({ color, title, image, className, priority }: { color: string; title: string; image?: string | null; className?: string; priority?: boolean }) {
  return (
    <div className={cn("relative overflow-hidden bg-gradient-to-br", coverClass(color), className)}>
      {image ? (
        <Image src={image} alt="" fill sizes="(max-width: 768px) 100vw, 480px" className="object-cover" priority={priority} />
      ) : (
        <>
          <span className="absolute -end-6 -top-6 size-24 rounded-full bg-white/30" />
          <span className="absolute -bottom-8 start-6 size-20 rounded-full bg-white/25" />
          <span className="absolute end-4 bottom-2 font-display text-5xl font-extrabold text-black/10 select-none">{initials(title)}</span>
        </>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-soft", className)} />;
}

// ── Form fields ─────────────────────────────────────────────────────

const fieldClass =
  "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition focus:border-mint focus:ring-4 focus:ring-mint/25 focus:outline-none disabled:opacity-60";

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldClass, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldClass, "min-h-28", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(fieldClass, "h-11", className)} {...props} />;
}

export function Tabs({ items, active }: { items: { href: string; label: string; count?: number }[]; active: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-soft p-1">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            "rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition",
            t.href === active ? "bg-card text-ink shadow-card" : "text-muted hover:text-ink",
          )}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="ms-1.5 rounded-full bg-mint-soft px-1.5 text-xs text-mint-ink">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Simple responsive table wrapper. */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-sm [&_td]:px-5 [&_td]:py-3 [&_th]:px-5 [&_th]:py-3 [&_th]:text-start [&_th]:font-semibold [&_thead]:bg-soft [&_thead]:text-muted [&_tbody_tr]:border-t [&_tbody_tr]:border-line", className)}>
        {children}
      </table>
    </div>
  );
}
