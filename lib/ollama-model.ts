import { BaseLlm } from "@google/adk";
import type { BaseLlmConnection } from "@google/adk";
import type { Content, FunctionDeclaration, Part } from "@google/genai";
import { OLLAMA_CHAT_URL, OLLAMA_MODEL } from "@/lib/ollama";

type OllamaToolCall = {
  id?: string;
  function: { name: string; arguments: Record<string, unknown> | string };
};

type OllamaChatMessage =
  | { role: "system" | "user" | "assistant"; content: string; tool_calls?: OllamaToolCall[] }
  | { role: "tool"; tool_name: string; content: string };

type OllamaResponse = {
  message?: {
    content?: string;
    tool_calls?: OllamaToolCall[];
  };
  error?: string;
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

function toOllamaMessages(contents: Content[]): OllamaChatMessage[] {
  const messages: OllamaChatMessage[] = [];

  for (const content of contents) {
    const role = content.role === "model" ? "assistant" : content.role === "user" ? "user" : null;
    if (!role) continue;

    const text = contentText(content);
    const toolCalls: OllamaToolCall[] = [];
    const functionResponses: Array<{ name: string; content: string }> = [];
    for (const part of content.parts ?? []) {
      if (part.functionCall?.name) {
        const id = part.functionCall.id ?? `call_${crypto.randomUUID()}`;
        toolCalls.push({
          id,
          function: {
            name: part.functionCall.name,
            arguments: part.functionCall.args ?? {},
          },
        });
      }
      if (part.functionResponse?.name) {
        const response = part.functionResponse.response ?? {};
        functionResponses.push({
          name: part.functionResponse.name,
          content: JSON.stringify(response),
        });
      }
    }

    if (toolCalls.length) {
      messages.push({
        role: "assistant",
        content: text,
        tool_calls: toolCalls,
      });
    } else if (functionResponses.length) {
      for (const response of functionResponses) {
        messages.push({
          role: "tool",
          tool_name: response.name,
          content: response.content,
        });
      }
    } else if (text) {
      messages.push({ role, content: text });
    }
  }
  return messages;
}

export class OllamaModel extends BaseLlm {
  constructor() {
    super({ model: OLLAMA_MODEL });
  }

  async *generateContentAsync(
    request: Parameters<BaseLlm["generateContentAsync"]>[0],
    _stream = false,
    abortSignal?: AbortSignal,
  ) {
    const messages = toOllamaMessages(request.contents);
    const instruction = getSystemInstruction(request.config?.systemInstruction);
    if (instruction) messages.unshift({ role: "system", content: instruction });

    const declarations = getFunctionDeclarations(request);
    const response = await fetch(OLLAMA_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        think: false,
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
            }
          : {}),
        options: {
          num_predict: 2048,
          temperature: 0.3,
        },
      }),
      signal: abortSignal,
    });
    const result = (await response.json()) as OllamaResponse;
    if (!response.ok) {
      throw new Error(result.error ?? `Ollama request failed with status ${response.status}.`);
    }

    const message = result.message;
    if (!message) throw new Error("Ollama returned an empty completion.");

    const parts: Part[] = [];
    if (message.content) parts.push({ text: message.content });
    for (const toolCall of message.tool_calls ?? []) {
      let args: unknown;
      if (typeof toolCall.function.arguments === "string") {
        try {
          args = JSON.parse(toolCall.function.arguments);
        } catch {
          throw new Error(`Ollama returned invalid JSON for tool "${toolCall.function.name}".`);
        }
      } else {
        args = toolCall.function.arguments;
      }
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        throw new Error(`Ollama returned invalid arguments for tool "${toolCall.function.name}".`);
      }
      parts.push({
        functionCall: {
          id: toolCall.id ?? `call_${crypto.randomUUID()}`,
          name: toolCall.function.name,
          args: args as Record<string, unknown>,
        },
      });
    }
    if (!parts.length) throw new Error("Ollama returned no text or tool call.");

    yield {
      content: { role: "model", parts },
      turnComplete: true,
    };
  }

  async connect(_request: Parameters<BaseLlm["connect"]>[0]): Promise<BaseLlmConnection> {
    throw new Error("Live connections are not supported by this Ollama adapter.");
  }
}
