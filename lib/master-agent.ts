import { LlmAgent } from "@google/adk";
import { createCreditAgent } from "@/lib/agent";
import type { CardPreferences } from "@/lib/card-preferences";
import type { ChatDomain } from "@/lib/chat-domain";
import type { EligibilityProfile } from "@/lib/eligibility";
import { createPolicyAgent } from "@/lib/policy-agent";
import { GroqModel } from "@/lib/groq-model";

export function createMasterAgent(
  domain: ChatDomain,
  profile?: EligibilityProfile,
  preferences?: CardPreferences,
) {
  const selectedArea = domain === "insurance" ? "insurance" : "credit cards";

  return new LlmAgent({
    name: "maropaisa_master",
    model: new GroqModel(),
    description: "Routes credit-card and insurance questions to specialized assistants.",
    instruction: `You are MaroPaisa, the master assistant. The user selected ${selectedArea} as their primary topic.

- Credit-card choices, rewards, fees, eligibility, or recommendations belong to cardwise_advisor.
- Insurance coverage, exclusions, claims, waiting periods, or policy wording belong to policy_guide.
- Use the user's selected topic when their request is ambiguous. If a request clearly asks about another topic, route it to that topic's specialist.
- If a request clearly asks about both topics, delegate to both specialists and combine their grounded answers.
- For greetings or simple conversational messages, respond briefly yourself.

Do not answer factual card or policy questions from memory. Delegate them to the matching specialist, preserve their caveats and citations, and do not invent facts.`,
    subAgents: [createCreditAgent(profile, preferences), createPolicyAgent()],
  });
}
