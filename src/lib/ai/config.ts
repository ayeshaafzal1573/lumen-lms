/*
 * Lumen AI configuration. Everything here is server-only: the API key is read from the
 * environment and never leaves this process (the browser only ever talks to /api/ai/*).
 */
export type AiProvider = "openai" | "gemini";

export type AiConfig = {
  provider: AiProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxSteps: number;
};

export const DEFAULT_MODEL = "gpt-4o-mini";
export const DEFAULT_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

function intFrom(value: string | undefined, fallback: number, min: number, max: number) {
  const n = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Returns null when no key is configured, so routes can answer 503 instead of crashing. */
export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig | null {
  const providerRaw = (env.LUMEN_AI_PROVIDER ?? "openai").trim().toLowerCase();
  const provider: AiProvider = providerRaw === "gemini" ? "gemini" : "openai";
  const apiKey =
    provider === "gemini"
      ? (env.GEMINI_API_KEY ?? env.LUMEN_AI_API_KEY ?? "").trim()
      : (env.LUMEN_AI_API_KEY ?? "").trim();
  if (!apiKey) return null;
  const model = (env.LUMEN_AI_MODEL ?? "").trim();
  const defaultModel = provider === "gemini" ? DEFAULT_GEMINI_MODEL : DEFAULT_MODEL;
  const defaultBase = provider === "gemini" ? DEFAULT_GEMINI_BASE_URL : DEFAULT_BASE_URL;
  // LUMEN_AI_BASE_URL is the OpenAI-compatible base; it must not override the Gemini endpoint.
  const baseUrlRaw =
    provider === "gemini"
      ? (env.GEMINI_BASE_URL ?? "").trim()
      : (env.LUMEN_AI_BASE_URL ?? "").trim();
  return {
    provider,
    apiKey,
    baseUrl: (baseUrlRaw || defaultBase).replace(/\/+$/, "") || defaultBase,
    model: model || defaultModel,
    timeoutMs: intFrom(env.LUMEN_AI_TIMEOUT_MS, 25_000, 5_000, 60_000),
    // Hard cap on model turns: each turn may call tools, so this also caps total work.
    maxSteps: intFrom(env.LUMEN_AI_MAX_STEPS, 4, 1, 8),
  };
}
