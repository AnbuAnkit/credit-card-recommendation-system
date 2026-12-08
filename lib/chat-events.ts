import type { Event } from "@google/adk";
import type { CreditCardSummary } from "@/lib/credit-cards";

export const requestCardEligibilityToolName = "request_card_eligibility";

export function isCardEligibilityRequestEvent(event: Event): boolean {
  return (event.content?.parts ?? []).some(
    (part) => part.functionResponse?.name === requestCardEligibilityToolName,
  );
}

export function isCardSearchEvent(event: Event): boolean {
  return (event.content?.parts ?? []).some(
    (part) => part.functionResponse?.name === "search_credit_cards",
  );
}

export function getCardsFromEvent(event: Event): CreditCardSummary[] {
  const cards: CreditCardSummary[] = [];
  for (const part of event.content?.parts ?? []) {
    const functionResponse = part.functionResponse;
    if (
      functionResponse?.name !== "search_credit_cards" ||
      !functionResponse.response ||
      typeof functionResponse.response !== "object" ||
      !("cards" in functionResponse.response) ||
      !Array.isArray(functionResponse.response.cards)
    ) {
      continue;
    }
    cards.push(...(functionResponse.response.cards as CreditCardSummary[]));
  }
  return cards;
}
