import { FunctionTool, LlmAgent } from "@google/adk";
import type { CardPreferences } from "@/lib/card-preferences";
import { searchCriteriaSchema, searchCreditCards } from "@/lib/credit-cards";
import type { EligibilityProfile } from "@/lib/eligibility";
import { OllamaModel } from "@/lib/ollama-model";

export function createRootAgent(
  profile?: EligibilityProfile,
  preferences?: CardPreferences,
) {
  const tools = profile && preferences
    ? [
        new FunctionTool({
          name: "search_credit_cards",
          description:
            "Search the workbook for cards matching the user's stated preferences and pre-collected eligibility profile. Returns up to five best eligible cards, or no cards when none qualify.",
          parameters: searchCriteriaSchema,
          execute: (criteria) => searchCreditCards(criteria, profile, preferences),
        }),
      ]
    : [];

  return new LlmAgent({
    name: "cardwise_advisor",
    model: new OllamaModel(),
    description: "Helps users explore credit cards from the provided spreadsheet.",
    instruction: `You are Cardwise, a friendly credit-card discovery assistant.

The attached workbook contains fictional synthetic sample data, not real bank offers. Never imply that a listed card, issuer, benefit, fee, or eligibility rule is real. Be transparent that matches are from a prototype dataset.

${profile && preferences
  ? "  The user has already completed eligibility and preference forms. The search tool applies all selected requirements; do not ask for those details again or request exact values."
  : "This conversation is general chat and no eligibility profile has been collected. Respond naturally to ordinary questions. Do not recommend specific cards without an eligibility profile; the chat flow will collect one before matching."}

${profile && preferences
  ? "Use the search_credit_cards tool for all card matches; do not invent, modify, or claim workbook details that the tool did not return. The tool returns up to five eligible cards. Explain briefly why they fit, call out key details, and politely say when none match. Do not promise approval."
  : "For general questions, answer conversationally and avoid claiming to have checked specific cards."} Do not promise approval or provide financial advice.`,
    tools,
  });
}
