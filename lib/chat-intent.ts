import { z } from "zod";
import { OLLAMA_CHAT_URL, OLLAMA_MODEL } from "@/lib/ollama";

const intentResultSchema = z.object({
  intent: z.enum(["recommendation", "chat"]),
});

type OllamaIntentResponse = {
  message?: { content?: string };
  error?: string;
};

export async function isRecommendationRequest(message: string): Promise<boolean> {
  const response = await fetch(OLLAMA_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      think: false,
      stream: false,
      messages: [
        {
          role: "system",
          content:
            'Classify the user message as "recommendation" when they want one or more specific credit cards selected, found, suggested, compared, or ranked from the available card catalog. Classify greetings, general credit-card questions, explanations, and ordinary conversation as "chat". Use meaning, not exact keywords. Return only a JSON object with an "intent" field whose value is "recommendation" or "chat".',
        },
        { role: "user", content: message },
      ],
      format: "json",
      options: {
        num_predict: 128,
        temperature: 0,
      },
    }),
  });

  const result = (await response.json()) as OllamaIntentResponse;
  if (!response.ok) {
    throw new Error(result.error ?? `Ollama intent classification failed with status ${response.status}.`);
  }

  const content = result.message?.content;
  if (!content) throw new Error("Ollama returned an empty chat-intent classification.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("Ollama returned invalid JSON for chat-intent classification.");
  }

  const intentResult = intentResultSchema.safeParse(parsed);
  if (!intentResult.success) {
    throw new Error("Ollama returned an unsupported chat-intent classification.");
  }

  return intentResult.data.intent === "recommendation";
}
