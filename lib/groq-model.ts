import { BaseLlm } from "@google/adk";
import type { BaseLlmConnection } from "@google/adk";
import type { Content, FunctionDeclaration, Part } from "@google/genai";

type GroqToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

type GroqChatMessage =
  | { role: "system" | "user" | "assistant"; content: string | null; tool_calls?: GroqToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: GroqToolCall[];
    };
  }>;
  error?: { message?: string };
};

const integerSchemaKeywords = new Set([
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "minProperties",
  "maxProperties",
]);

function contentText(content: Content): string {
  return (content.parts ?? [])
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n");
}

function getSystemInstruction(instruction: unknown): string {
  if (typeof instruction === "string") return instruction;
  if (
    instruction &&
    typeof instruction === "object" &&
    "parts" in instruction &&
    Array.isArray(instruction.parts)
  ) {
    return instruction.parts
      .map((part) =>
        part && typeof part === "object" && "text" in part && typeof part.text === "string"
          ? part.text
          : "",
      )
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function getFunctionDeclarations(request: Parameters<BaseLlm["generateContentAsync"]>[0]) {
  const declarations: FunctionDeclaration[] = [];
  for (const tool of request.config?.tools ?? []) {
    if ("functionDeclarations" in tool && Array.isArray(tool.functionDeclarations)) {
      declarations.push(...tool.functionDeclarations);
    }
  }
  return declarations;
}

function normalizeJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(normalizeJsonSchema);
  if (!schema || typeof schema !== "object") return schema;

  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "type" && typeof value === "string") {
      normalized[key] = value.toLowerCase();
    } else if (
      integerSchemaKeywords.has(key) &&
      (typeof value === "string" || typeof value === "number")
    ) {
      const integerValue = Number(value);
      normalized[key] = Number.isInteger(integerValue) ? integerValue : value;
    } else {
      normalized[key] = normalizeJsonSchema(value);
    }
  }
  return normalized;
}

function getRateLimitRetryDelay(response: Response, message?: string): number | undefined {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now());
  }

  const retryMessage = message?.match(/try again in\s+([\d.]+)\s*(ms|s)\b/i);
  if (!retryMessage) return undefined;

  const amount = Number(retryMessage[1]);
  return retryMessage[2]?.toLowerCase() === "ms" ? amount : amount * 1000;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function toGroqMessages(contents: Content[]): GroqChatMessage[] {
  const messages: GroqChatMessage[] = [];
  const toolIds = new Map<string, string>();

  for (const content of contents) {
    const role = content.role === "model" ? "assistant" : content.role === "user" ? "user" : null;
    if (!role) continue;

    const text = contentText(content);
    const toolCalls: GroqToolCall[] = [];
    const functionResponses: Array<{ id: string; name: string; content: string }> = [];
    for (const part of content.parts ?? []) {
      if (part.functionCall?.name) {
        const id = part.functionCall.id ?? `call_${crypto.randomUUID()}`;
        toolIds.set(part.functionCall.name, id);
        toolCalls.push({
          id,
          type: "function",
          function: {
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args ?? {}),
          },
        });
      }
      if (part.functionResponse?.name) {
        const response = part.functionResponse.response ?? {};
        functionResponses.push({
          id:
            part.functionResponse.id ??
            toolIds.get(part.functionResponse.name) ??
            `call_${crypto.randomUUID()}`,
          name: part.functionResponse.name,
          content: JSON.stringify(response),
        });
      }
    }

    if (toolCalls.length) {
      messages.push({
        role: "assistant",
        content: text || null,
        tool_calls: toolCalls,
      });
    } else if (functionResponses.length) {
      for (const response of functionResponses) {
        messages.push({
          role: "tool",
          tool_call_id: response.id,
          content: response.content,
        });
      }
    } else if (text) {
      messages.push({ role, content: text });
    }
  }
  return messages;
}

export class GroqModel extends BaseLlm {
  constructor() {
    super({ model: "openai/gpt-oss-120b" });
  }

  async *generateContentAsync(
    request: Parameters<BaseLlm["generateContentAsync"]>[0],
    _stream = false,
    abortSignal?: AbortSignal,
  ) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY is required to call the Groq model.");

    const messages = toGroqMessages(request.contents);
    const instruction = getSystemInstruction(request.config?.systemInstruction);
    if (instruction) messages.unshift({ role: "system", content: instruction });

    const declarations = getFunctionDeclarations(request);
    const requestBody = JSON.stringify({
      model: "openai/gpt-oss-120b",
      messages,
      ...(declarations.length
        ? {
            tools: declarations.map((declaration) => ({
              type: "function",
              function: {
                name: declaration.name,
                description: declaration.description,
                parameters: normalizeJsonSchema(
                  declaration.parameters ?? { type: "OBJECT", properties: {} },
                ),
              },
            })),
            tool_choice: "auto",
          }
        : {}),
      max_completion_tokens: 2048,
      reasoning_effort: "low",
      reasoning_format: "hidden",
      temperature: 0.3,
    });

    let response: Response;
    let result: GroqResponse;
    let retriedRateLimit = false;
    while (true) {
      response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
        signal: abortSignal,
      });
      result = (await response.json()) as GroqResponse;
      if (response.status !== 429 || retriedRateLimit) break;

      const retryDelay = getRateLimitRetryDelay(response, result.error?.message);
      if (retryDelay === undefined || retryDelay > 30_000) break;
      await wait(retryDelay + 250);
      retriedRateLimit = true;
    }

    if (!response.ok) {
      throw new Error(result.error?.message ?? `Groq request failed with status ${response.status}.`);
    }

    const message = result.choices?.[0]?.message;
    if (!message) throw new Error("Groq returned an empty completion.");

    const parts: Part[] = [];
    if (message.content) parts.push({ text: message.content });
    for (const toolCall of message.tool_calls ?? []) {
      let args: unknown;
      try {
        args = JSON.parse(toolCall.function.arguments);
      } catch {
        throw new Error(`Groq returned invalid JSON for tool "${toolCall.function.name}".`);
      }
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        throw new Error(`Groq returned invalid arguments for tool "${toolCall.function.name}".`);
      }
      parts.push({
        functionCall: {
          id: toolCall.id,
          name: toolCall.function.name,
          args: args as Record<string, unknown>,
        },
      });
    }
    if (!parts.length) throw new Error("Groq returned no text or tool call.");

    yield {
      content: { role: "model", parts },
      turnComplete: true,
    };
  }

  async connect(_request: Parameters<BaseLlm["connect"]>[0]): Promise<BaseLlmConnection> {
    throw new Error("Live connections are not supported by this Groq adapter.");
  }
}
