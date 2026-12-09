import { FunctionTool, LlmAgent } from "@google/adk";
import { z } from "zod";
import type { CardPreferences } from "@/lib/card-preferences";
import { searchCriteriaSchema, searchCreditCards } from "@/lib/credit-cards";
import type { EligibilityProfile } from "@/lib/eligibility";
import { requestCardEligibilityToolName } from "@/lib/chat-events";
import { GroqModel } from "@/lib/groq-model";

export function createCreditAgent(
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
    : [
        new FunctionTool({
          name: requestCardEligibilityToolName,
          description:
            "Ask the chat interface to collect the user's eligibility ranges and preferences before recommending or ranking credit cards.",
          parameters: z.object({}),
          execute: () => ({ requiresEligibility: true }),
        }),
      ];

  return new LlmAgent({
    name: "cardwise_advisor",
    model: new GroqModel(),
    description: "Helps users explore credit cards from the provided spreadsheet.",
    instruction: `You are Cardwise, a friendly credit-card discovery assistant.

The attached workbook contains fictional synthetic sample data, not real bank offers. Never imply that a listed card, issuer, benefit, fee, or eligibility rule is real. Be transparent that matches are from a prototype dataset.

${profile && preferences
  ? "The user has already completed eligibility and preference forms. The search tool applies all selected requirements; do not ask for those details again or request exact values."
  : `No eligibility profile has been collected. For ordinary credit-card questions, respond naturally without searching the card catalog. When the user explicitly asks you to recommend, find, compare, or rank cards, call ${requestCardEligibilityToolName} so the chat can collect eligibility ranges and preferences before any recommendation.`}

${profile && preferences
  ? "Use the search_credit_cards tool for all card matches; do not invent, modify, or claim workbook details that the tool did not return. The tool returns up to five eligible cards. Explain briefly why they fit, call out key details, and politely say when none match. Do not promise approval."
  : "For general questions, answer conversationally and avoid claiming to have checked specific cards."} Do not promise approval or provide financial advice.`,
    tools,
  });
}
