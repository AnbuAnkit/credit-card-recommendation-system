import { LlmAgent } from "@google/adk";
import { createCreditAgent } from "@/lib/credit-agent";
import type { CardPreferences } from "@/lib/card-preferences";
import type { ChatDomain } from "@/lib/chat-domain";
import type { EligibilityProfile } from "@/lib/eligibility";
import { createPolicyAgent } from "@/lib/policy-agent";
import { GroqModel } from "@/lib/groq-model";

export function createMasterAgent(
  domain: ChatDomain,
  profile?: EligibilityProfile,
  preferences?: CardPreferences,
  isIntroduction = false,
) {
  const selectedArea = domain === "insurance" ? "insurance" : "credit cards";
  const introInstruction = isIntroduction
    ? `The user has just selected ${selectedArea}. For this first reply, you MUST delegate to the matching specialist using ADK agent transfer. Have that specialist briefly introduce what it can help with and ask what the user is looking for in this area. Do not answer this introduction yourself.`
    : "";
  return new LlmAgent({
    name: "maropaisa_master",
    model: new GroqModel(),
    description: "Routes credit-card and insurance questions to specialized assistants.",
    instruction: `You are MaroPaisa, the master assistant. The user selected ${selectedArea} as their primary topic.
${introInstruction}

- Credit-card choices, rewards, fees, eligibility, or recommendations belong to cardwise_advisor.
- Insurance coverage, exclusions, claims, waiting periods, or policy wording belong to policy_guide.
- Use the user's selected topic when their request is ambiguous. If a request clearly asks about another topic, route it to that topic's specialist.
- If a request clearly asks about both topics, delegate to both specialists and combine their grounded answers.
- For greetings or simple conversational messages, respond briefly yourself unless this is the initial category introduction, which must be delegated as instructed above.

Do not answer factual card or policy questions from memory. Delegate them to the matching specialist, preserve their caveats and citations, and do not invent facts.`,
    subAgents: [createCreditAgent(profile, preferences), createPolicyAgent()],
  });
}
