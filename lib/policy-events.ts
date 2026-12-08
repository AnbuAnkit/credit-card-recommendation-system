import type { Event } from "@google/adk";
import { policySearchToolName, type PolicyMatch } from "@/lib/policy-store";

export function getPolicySourcesFromEvent(event: Event): PolicyMatch[] {
  const sources: PolicyMatch[] = [];
  for (const part of event.content?.parts ?? []) {
    const functionResponse = part.functionResponse;
    if (functionResponse?.name !== policySearchToolName) continue;
    const response = functionResponse.response;
    if (
      !response ||
      typeof response !== "object" ||
      !("results" in response) ||
      !Array.isArray(response.results)
    ) {
      continue;
    }

    for (const result of response.results) {
      if (!result || typeof result !== "object") continue;
      const { source, page, text, score } = result as Record<string, unknown>;
      if (typeof text !== "string" || !text) continue;
      sources.push({
        source: typeof source === "string" ? source : "Unknown source",
        page: typeof page === "number" ? page : 0,
        text,
        score: typeof score === "number" ? score : 0,
      });
    }
  }
  return sources;
}
