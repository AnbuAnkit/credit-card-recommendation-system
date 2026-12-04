import { z } from "zod";

const intentResultSchema = z.object({
  intent: z.enum(["recommendation", "chat"]),
});

type GroqIntentResponse = {
  choices?: Array<{ message?: { content?: string | null } }>;
  error?: { message?: string };
};

export async function isRecommendationRequest(message: string): Promise<boolean> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is required to classify chat intent.");

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      messages: [
        {
          role: "system",
          content:
            'Classify the user message as "recommendation" when they want one or more specific credit cards selected, found, suggested, compared, or ranked from the available card catalog. Classify greetings, general credit-card questions, explanations, and ordinary conversation as "chat". Use meaning, not exact keywords. Return only a JSON object with an "intent" field whose value is "recommendation" or "chat".',
        },
        { role: "user", content: message },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 48,
      reasoning_effort: "low",
      reasoning_format: "hidden",
      temperature: 0,
    }),
  });

  const result = (await response.json()) as GroqIntentResponse;
  if (!response.ok) {
    throw new Error(result.error?.message ?? `Groq intent classification failed with status ${response.status}.`);
  }

  const content = result.choices?.[0]?.message?.content;
  if (!content) throw new Error("Groq returned an empty chat-intent classification.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("Groq returned invalid JSON for chat-intent classification.");
  }

  const intentResult = intentResultSchema.safeParse(parsed);
  if (!intentResult.success) {
    throw new Error("Groq returned an unsupported chat-intent classification.");
  }

  return intentResult.data.intent === "recommendation";
}
