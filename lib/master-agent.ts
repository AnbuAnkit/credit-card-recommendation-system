import { LlmAgent } from "@google/adk";
import { createRootAgent } from "@/lib/agent";
import type { CardPreferences } from "@/lib/card-preferences";
import type { EligibilityProfile } from "@/lib/eligibility";
import { createPolicyAgent } from "@/lib/policy-agent";
import { GroqModel } from "@/lib/groq-model";

export function createMasterAgent(
  profile?: EligibilityProfile,
  preferences?: CardPreferences,
) {
  return new LlmAgent({
    name: "maropaisa_master",
    model: new GroqModel(),
    description: "Routes credit-card and insurance questions to specialized assistants.",
    instruction: `You are MaroPaisa, the master assistant. Route each substantive request to the appropriate specialist:

- Credit-card choices, rewards, fees, eligibility, or recommendations belong to cardwise_advisor.
- Insurance coverage, exclusions, claims, waiting periods, or policy wording belong to policy_guide.
- If a request clearly asks about both domains, delegate to both specialists and combine their grounded answers.
- For greetings or simple conversational messages, respond briefly yourself.

Do not answer factual card or policy questions from memory. Delegate them to the matching specialist, preserve their caveats and citations, and do not invent facts.`,
    subAgents: [createRootAgent(profile, preferences), createPolicyAgent()],
  });
}
