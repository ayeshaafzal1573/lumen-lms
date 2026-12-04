/*
 * A tiny provider-compatible tool-calling client (OpenAI "chat completions" shape).
 *
 * Why not an SDK? The agent loop needs three things — messages, tool schemas and a timeout —
 * and fetch gives them without another dependency. Any OpenAI-compatible endpoint works by
 * pointing LUMEN_AI_BASE_URL at it, so the model stays a server-side configuration choice.
 */
import type { AiConfig } from "./config";

export type ToolDefinition = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ToolCall = { id: string; name: string; arguments: string };

export type ModelMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export type AssistantTurn = { content: string | null; toolCalls: ToolCall[] };

/** The only thing the agent loop knows about the model — swapped for a fake in tests. */
export interface ChatModel {
  complete(messages: ModelMessage[], tools: ToolDefinition[], signal?: AbortSignal): Promise<AssistantTurn>;
}

export class AiUnavailableError extends Error {}
export class AiTimeoutError extends Error {}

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

export function createChatModel(config: AiConfig, fetchImpl: typeof fetch = fetch): ChatModel {
  return {
    async complete(messages, tools, signal) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("timeout")), config.timeoutMs);
      const forwardAbort = () => controller.abort();
      signal?.addEventListener("abort", forwardAbort);
      try {
        const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model,
            messages: messages.map(toWire),
            // Some providers reject an empty tools array, so only send it when there are tools.
            ...(tools.length > 0 ? { tools, tool_choice: "auto" } : {}),
            temperature: 0.2,
            // Small cap: a shorter answer is both cheaper and noticeably faster on slow models.
            max_tokens: 800,
          }),
          signal: controller.signal,
        });
        if (!response.ok) throw new AiUnavailableError(`Model request failed with status ${response.status}`);
        const data = (await response.json()) as {
          choices?: { message?: { content?: unknown; tool_calls?: unknown } }[];
        };
        const message = data.choices?.[0]?.message ?? {};
        const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
        const toolCalls: ToolCall[] = rawCalls.flatMap((raw: unknown) => {
          const call = raw as { id?: unknown; function?: { name?: unknown; arguments?: unknown } };
          const name = typeof call?.function?.name === "string" ? call.function.name : "";
          if (!name) return [];
          const args = call.function?.arguments;
          return [
            {
              id: typeof call.id === "string" ? call.id : `call_${name}`,
              name,
              arguments: typeof args === "string" ? args : JSON.stringify(args ?? {}),
            },
          ];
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
