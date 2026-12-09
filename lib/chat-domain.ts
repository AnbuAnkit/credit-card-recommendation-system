import { z } from "zod";

export const chatDomainSchema = z.enum(["insurance", "credit-card"]);
export type ChatDomain = z.infer<typeof chatDomainSchema>;
export const chatDomains: ChatDomain[] = ["insurance", "credit-card"];

export const chatDomainLabels: Record<ChatDomain, string> = {
  insurance: "Insurance",
  "credit-card": "Credit Card",
};
