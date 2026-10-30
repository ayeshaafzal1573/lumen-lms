import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/auth/user";

export type ActionResult = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  redirectTo?: string;
};

export function fail(message: string, fieldErrors?: ActionResult["fieldErrors"]): ActionResult {
  return { ok: false, message, fieldErrors };
}

export function ok(message?: string, extra: Omit<ActionResult, "ok" | "message"> = {}): ActionResult {
  return { ok: true, message, ...extra };
}

/** Converts FormData into a plain object; repeated keys become arrays. */
export function formToObject(formData: FormData) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    if (key in out) {
      const current = out[key];
      out[key] = Array.isArray(current) ? [...current, value] : [current, value];
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function parseForm<T extends z.ZodType>(schema: T, formData: FormData) {
  const result = schema.safeParse(formToObject(formData));
  if (result.success) return { data: result.data as z.infer<T>, error: null };
  const flat = z.flattenError(result.error);
  const first = Object.values(flat.fieldErrors).flat()[0] || flat.formErrors[0] || "Please check the form.";
  return { data: null, error: fail(String(first), flat.fieldErrors as Record<string, string[]>) };
}

/** Wraps an action body, turning thrown errors into friendly results. */
export async function guard(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof AuthError) return { ok: false, message: error.message };
    if (isRedirectError(error)) throw error;
    if (isUniqueViolation(error)) return { ok: false, message: "That value is already in use. Please choose another." };
    console.error(error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

function isRedirectError(error: unknown) {
  return typeof error === "object" && error !== null && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_");
}

export function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "P2002";
}

// ── Reusable field schemas ──────────────────────────────────────────

export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().max(max).optional().transform((v) => v || null));

export const requiredText = (max: number, label = "This field") =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : ""),
    z.string().min(1, `${label} is required`).max(max, `${label} is too long`),
  );

export const emailField = z.preprocess(
  (v) => (typeof v === "string" ? v.trim().toLowerCase() : ""),
  z.email("Please enter a valid email address").max(254),
);

export const intField = (min = 0, max = 1_000_000) =>
  z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(min).max(max));

export const dateField = z.preprocess(
  (v) => (typeof v === "string" && v ? new Date(v) : undefined),
  z.date({ error: "Please pick a valid date" }),
);

export const optionalDate = z.preprocess(
  (v) => (typeof v === "string" && v ? new Date(v) : undefined),
  z.date().optional(),
);

export const optionalUrl = z.preprocess(
  (v) => (typeof v === "string" ? v.trim() : ""),
  z
    .string()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Use a full https:// URL")
    .transform((v) => v || null),
);

export const passwordField = z.string().min(8, "Password must be at least 8 characters").max(200, "Password is too long");
