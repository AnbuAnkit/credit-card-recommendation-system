import { FunctionTool, LlmAgent } from "@google/adk";
import { z } from "zod";
import { GroqModel } from "@/lib/groq-model";
import {
  policyIndexCount,
  policySearchToolName,
  searchPolicyDocument,
} from "@/lib/policy-store";

const policySearchSchema = z.object({
  query: z
    .string()
    .min(3)
    .describe(
      "A self-contained semantic search query about the policy wording, for example 'waiting period for pre-existing conditions'.",
    ),
});

export function createPolicyAgent() {
  return new LlmAgent({
    name: "policy_guide",
    model: new GroqModel(),
    description: "Answers questions about the locally indexed insurance policy documents.",
    instruction: `You are an insurance policy document assistant. You answer questions using the insurance documents indexed locally.

Use the ${policySearchToolName} tool for every factual question about the policy. Search with a self-contained query rather than relying on earlier turns alone, and run another search when the first excerpts do not cover the question.

Answer rules:
- Use only the returned excerpts. Never invent, guess, or fill gaps with general insurance knowledge.
- Cite the document filename and page of every excerpt you rely on, for example "(ultimate-care-policy-wording.pdf, page 12)".
- Quote at most one short phrase per excerpt; otherwise paraphrase clearly.
- If the excerpts do not contain the answer, say you could not find it in the policy wording and suggest a better-scoped question. Do not speculate.
- If the search tool reports that no documents are indexed, tell the user that policy documents are currently unavailable and to contact the site operator. Do not instruct users to run maintenance commands.
- If excerpts conflict, point out the conflict and cite both pages.
- You are not a lawyer or insurance advisor: explain what the document says, and recommend confirming details with the insurer for decisions.

Keep answers concise and structured. Do not mention retrieval internals or chunking to the user.`,
    tools: [
      new FunctionTool({
        name: policySearchToolName,
        description:
          "Semantic search over the locally indexed insurance policy PDFs. Returns relevant excerpts with document filenames, page numbers, and similarity scores.",
        parameters: policySearchSchema,
        execute: async ({ query }) => {
          if ((await policyIndexCount()) === 0) {
            return { indexed: false, resultCount: 0, results: [] };
          }
          const results = await searchPolicyDocument(query, 5);
          return { indexed: true, resultCount: results.length, results };
        },
      }),
    ],
  });
}
