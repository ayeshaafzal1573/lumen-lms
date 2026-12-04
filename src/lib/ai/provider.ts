/*
 * Provider-compatible tool-calling clients (OpenAI chat completions + Gemini).
 *
 * The agent loop only depends on the `ChatModel` interface, so providers are swappable.
 */
import type { AiConfig } from "./config";

export type ToolDefinition = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ToolCall = { id: string; name: string; arguments: string; thoughtSignature?: string };

export type ModelMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export type AssistantTurn = { content: string | null; toolCalls: ToolCall[] };

export interface ChatModel {
  complete(messages: ModelMessage[], tools: ToolDefinition[], signal?: AbortSignal): Promise<AssistantTurn>;
}

export class AiUnavailableError extends Error {}
export class AiTimeoutError extends Error {}

/* ── OpenAI-compatible ─────────────────────────────────────────────── */

type WireMessage = Record<string, unknown>;

function toWire(message: ModelMessage): WireMessage {
  if (message.role === "assistant") {
    return {
      role: "assistant",
      content: message.content ?? "",
      ...(message.toolCalls.length > 0
        ? {
            tool_calls: message.toolCalls.map((call) => ({
              id: call.id,
              type: "function",
              function: { name: call.name, arguments: call.arguments },
            })),
          }
        : {}),
    };
  }
  if (message.role === "tool") {
    return { role: "tool", tool_call_id: message.toolCallId, name: message.name, content: message.content };
  }
  return { role: message.role, content: message.content };
}

function createOpenAiChatModel(config: AiConfig, fetchImpl: typeof fetch = fetch): ChatModel {
  return {
    async complete(messages, tools, signal) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("timeout")), config.timeoutMs);
      const forwardAbort = () => controller.abort();
      signal?.addEventListener("abort", forwardAbort);
      const send = () =>
        fetchImpl(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify({
            model: config.model,
            messages: messages.map(toWire),
            ...(tools.length > 0 ? { tools, tool_choice: "auto" } : {}),
            temperature: 0.2,
            max_tokens: 800,
          }),
          signal: controller.signal,
        });
      try {
        let response = await send();
        if ((response.status === 429 || response.status === 503) && !controller.signal.aborted) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          if (!controller.signal.aborted) response = await send();
        }
        if (!response.ok) throw new AiUnavailableError(`Model request failed with status ${response.status}`);
        const data = (await response.json()) as { choices?: { message?: { content?: unknown; tool_calls?: unknown } }[] };
        const message = data.choices?.[0]?.message ?? {};
        const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
        const toolCalls: ToolCall[] = rawCalls.flatMap((raw: unknown) => {
          const call = raw as { id?: unknown; function?: { name?: unknown; arguments?: unknown } };
          const name = typeof call?.function?.name === "string" ? call.function.name : "";
          if (!name) return [];
          const args = call.function?.arguments;
          return [{ id: typeof call.id === "string" ? call.id : `call_${name}`, name, arguments: typeof args === "string" ? args : JSON.stringify(args ?? {}) }];
        });
        return { content: typeof message.content === "string" ? message.content : null, toolCalls };
      } catch (error) {
        if (error instanceof AiUnavailableError) throw error;
        if (controller.signal.aborted) throw new AiTimeoutError("The model request timed out.");
        throw new AiUnavailableError("The model could not be reached.");
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    },
  };
}

/* ── Gemini (REST, function calling) ──────────────────────────────── */

function toGeminiRole(role: ModelMessage["role"]): string {
  if (role === "assistant") return "model";
  if (role === "tool") return "user"; // tool results go back as user parts with functionResponse
  return "user";
}

function toGeminiParts(message: ModelMessage): unknown[] {
  if (message.role === "assistant") {
    const parts: unknown[] = [];
    if (message.content) parts.push({ text: message.content });
    for (const call of message.toolCalls) {
      let args: unknown = {};
      try { args = JSON.parse(call.arguments || "{}"); } catch { args = {}; }
      const fc: Record<string, unknown> = { functionCall: { name: call.name, args } };
      if (call.thoughtSignature) fc.thoughtSignature = call.thoughtSignature;
      parts.push(fc);
    }
    if (parts.length === 0) parts.push({ text: "" });
    return parts;
  }
  if (message.role === "tool") {
    let result: unknown = {};
    try { result = JSON.parse(message.content); } catch { result = { text: message.content }; }
    return [{ functionResponse: { name: message.name, response: { result } } }];
  }
  return [{ text: message.content }];
}

function sanitizeSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeSchema);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === "additionalProperties" || k === "$schema" || k === "title") continue;
      out[k] = sanitizeSchema(v);
    }
    return out;
  }
  return value;
}

function createGeminiChatModel(config: AiConfig, fetchImpl: typeof fetch = fetch): ChatModel {
  return {
    async complete(messages, tools, signal) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("timeout")), config.timeoutMs);
      const forwardAbort = () => controller.abort();
      signal?.addEventListener("abort", forwardAbort);

      // Gemini uses a systemInstruction separate from contents.
      const systemMessages = messages.filter((m) => m.role === "system");
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: toGeminiRole(m.role), parts: toGeminiParts(m) }));

      const body: Record<string, unknown> = {
        contents,
        generationConfig: { temperature: 0.2, maxOutputTokens: 800 },
      };
      if (systemMessages.length > 0) {
        body.systemInstruction = { parts: systemMessages.map((m) => ({ text: m.content })) };
      }
      if (tools.length > 0) {
        body.tools = [
          {
            functionDeclarations: tools.map((t) => ({
              name: t.function.name,
              description: t.function.description,
              parameters: sanitizeSchema(t.function.parameters),
            })),
          },
        ];
      }

      const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const send = () =>
        fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

      try {
        let response = await send();
        if ((response.status === 429 || response.status === 503) && !controller.signal.aborted) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          if (!controller.signal.aborted) response = await send();
        }
        if (!response.ok) throw new AiUnavailableError(`Model request failed with status ${response.status}`);
        const data = (await response.json()) as {
          candidates?: { content?: { parts?: unknown[] } }[];
        };
        const parts = data.candidates?.[0]?.content?.parts ?? [];
        const textParts = parts.filter((p: any) => typeof p?.text === "string").map((p: any) => p.text).join("");
        const calls = parts
          .map((p: any, idx: number) => {
            const fc = p?.functionCall;
            if (!fc) return null;
            return {
              id: `gemini_${fc.name}_${idx}`,
              name: String(fc.name),
              arguments: JSON.stringify(fc.args ?? {}),
              thoughtSignature: typeof p?.thoughtSignature === "string" ? p.thoughtSignature : undefined,
            };
          })
          .filter(Boolean) as ToolCall[];
        return { content: textParts || null, toolCalls: calls };
      } catch (error) {
        if (error instanceof AiUnavailableError) throw error;
        if (controller.signal.aborted) throw new AiTimeoutError("The model request timed out.");
        throw new AiUnavailableError("The model could not be reached.");
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    },
  };
}

export function createChatModel(config: AiConfig, fetchImpl: typeof fetch = fetch): ChatModel {
  if (config.provider === "gemini") return createGeminiChatModel(config, fetchImpl);
  return createOpenAiChatModel(config, fetchImpl);
}