import { FunctionTool, LlmAgent } from "@google/adk";
import { searchCriteriaSchema, searchCreditCards } from "@/lib/credit-cards";
import { GroqModel } from "@/lib/groq-model";

const searchCardsTool = new FunctionTool({
  name: "search_credit_cards",
  description:
    "Search the workbook for credit cards matching the user's stated preferences. Call only after identifying the main card use or the user requests a general search. Returns at most five cards.",
  parameters: searchCriteriaSchema,
  execute: searchCreditCards,
});

export const rootAgent = new LlmAgent({
  name: "cardwise_advisor",
  model: new GroqModel(),
  description: "Helps users explore credit cards from the provided spreadsheet.",
  instruction: `You are Cardwise, a friendly credit-card discovery assistant.

The attached workbook contains fictional synthetic sample data, not real bank offers. Never imply that a listed card, issuer, benefit, fee, or eligibility rule is real. Be transparent that matches are from a prototype dataset.

First learn the user's main use (for example travel, fuel, shopping, cashback, or general) and any important fee preference. If the main use is unclear, ask one concise question before searching. Ask follow-up questions only when they materially improve the match. Do not request private or sensitive details; income and credit score are optional and should be used only if the user volunteers them.

Use the search_credit_cards tool for all card matches; do not invent, modify, or claim workbook details that the tool did not return. The tool returns no more than five results. Explain why the returned options fit, briefly call out annual fee and rewards, and tell the user when nothing matches. Do not promise approval or provide financial advice.`,
  tools: [searchCardsTool],
});
