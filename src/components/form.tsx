"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { buttonClass } from "@/components/ui";
import { useI18n } from "@/components/i18n-provider";

type Result = { ok: boolean; message?: string; redirectTo?: string };
type Action = (prev: Result | null, formData: FormData) => Promise<Result>;

/**
 * Form wired to a server action that returns an ActionResult: shows success/error messages,
 * follows `redirectTo`, and optionally clears itself after a successful submit.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.redirectTo) router.push(state.redirectTo);
    else if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, router, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.message && (
        <p
          role="status"
          className={cn(
            "mt-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
            state.ok ? "bg-mint-soft text-mint-ink" : "bg-peach-soft text-peach-ink",
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  pending: pendingLabel,
  variant,
  size,
  className,
}: {
  children: ReactNode;
  pending?: string;
  variant?: "primary" | "dark" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const { t } = useI18n();
  return (
    <button type="submit" disabled={pending} className={cn(buttonClass({ variant, size }), className)}>
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {pending ? (pendingLabel ?? t("common.saving")) : children}
    </button>
  );
}

/** A submit button that asks for confirmation before submitting its form. */
export function ConfirmButton({ children, message, className }: { children: ReactNode; message: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className ?? buttonClass({ variant: "danger", size: "sm" })}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
