import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { InMemorySessionService, Runner, stringifyContent } from "@google/adk";
import { cardPreferencesSchema, type CardPreferences } from "@/lib/card-preferences";
import {
  getCardsFromEvent,
  isCardEligibilityRequestEvent,
  isCardSearchEvent,
} from "@/lib/chat-events";
import { eligibilityProfileSchema, type EligibilityProfile } from "@/lib/eligibility";
import { chatDomainSchema } from "@/lib/chat-domain";
import { getPolicySourcesFromEvent } from "@/lib/policy-events";
import { createMasterAgent } from "@/lib/master-agent";
import { getIndexedPolicyNames, type PolicyMatch } from "@/lib/policy-store";

export const runtime = "nodejs";

const appName = "maropaisa";
const userId = "local-user";
const sessionService = new InMemorySessionService();

type ChatRequest = {
  message?: unknown;
  sessionId?: unknown;
  domain?: unknown;
  intent?: unknown;
  eligibilityProfile?: unknown;
  cardPreferences?: unknown;
};

export async function POST(request: Request) {
  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (body.intent !== undefined && body.intent !== "introduction") {
    return NextResponse.json({ error: "Invalid chat request intent." }, { status: 400 });
  }
  const isIntroduction = body.intent === "introduction";
  let message: string;
  if (isIntroduction) {
    message = "";
  } else {
    if (typeof body.message !== "string" || !body.message.trim() || body.message.length > 2000) {
      return NextResponse.json(
        { error: "Enter a message between 1 and 2,000 characters." },
        { status: 400 },
      );
    }
    message = body.message.trim();
  }
  if (body.sessionId !== undefined && typeof body.sessionId !== "string") {
    return NextResponse.json({ error: "Invalid chat session." }, { status: 400 });
  }
  const domainResult = chatDomainSchema.safeParse(body.domain);
  if (!domainResult.success) {
    return NextResponse.json(
      { error: "Choose Insurance or Credit Card before chatting." },
      { status: 400 },
    );
  }
  const domain = domainResult.data;
  const availablePolicies =
    isIntroduction && domain === "insurance" ? getIndexedPolicyNames() : undefined;
  if (isIntroduction) {
    message = `Introduce yourself as the ${domain === "insurance" ? "insurance" : "credit-card"} specialist, briefly explain what you can help with, and ask what the user is looking for in that area.`;
  }
  let eligibilityProfile: EligibilityProfile | undefined;
  let cardPreferences: CardPreferences | undefined;
  if (body.eligibilityProfile !== undefined) {
    const eligibilityResult = eligibilityProfileSchema.safeParse(body.eligibilityProfile);
    if (!eligibilityResult.success) {
      return NextResponse.json(
        { error: "Select an age, income, employment, and credit-score range before chatting." },
        { status: 400 },
      );
    }
    eligibilityProfile = eligibilityResult.data;
  }
  if (body.cardPreferences !== undefined) {
    const preferencesResult = cardPreferencesSchema.safeParse(body.cardPreferences);
    if (!preferencesResult.success) {
      return NextResponse.json(
        { error: "Select a card type, fee, and lounge preference before searching." },
        { status: 400 },
      );
    }
    cardPreferences = preferencesResult.data;
  }
  if (Boolean(eligibilityProfile) !== Boolean(cardPreferences)) {
    return NextResponse.json(
      { error: "Both eligibility and card-preference forms are required for recommendations." },
      { status: 400 },
    );
  }
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json(
      { error: "Add GROQ_API_KEY to your environment to enable the assistant." },
      { status: 503 },
    );
  }

  try {
    const sessionId =
      typeof body.sessionId === "string" && body.sessionId
        ? body.sessionId
        : randomUUID();
    const session = await sessionService.getSession({ appName, userId, sessionId });
    if (session) {
      if (typeof body.sessionId !== "string" || !body.sessionId) {
        return NextResponse.json({ error: "Could not create a new chat session." }, { status: 500 });
      }
    } else {
      if (body.sessionId) {
        return NextResponse.json({ error: "Chat session was not found. Start a new chat." }, { status: 404 });
      }
      await sessionService.createSession({ appName, userId, sessionId });
    }

    const runner = new Runner({
      appName,
      agent: createMasterAgent(
        domain,
        eligibilityProfile,
        cardPreferences,
        isIntroduction,
      ),
      sessionService,
    });
    let reply = "";
    let cards: ReturnType<typeof getCardsFromEvent> = [];
    let searchedCards = false;
    let requiresEligibility = false;
    const sources: PolicyMatch[] = [];
    for await (const event of runner.runAsync({
      userId,
      sessionId,
      newMessage: { role: "user", parts: [{ text: message }] },
    })) {
      if (event.errorMessage) {
        throw new Error(
          `ADK model error${event.errorCode ? ` (${event.errorCode})` : ""}: ${event.errorMessage}`,
        );
      }
      const eventText = stringifyContent(event);
      if (eventText && event.author !== "user") reply = eventText;
      if (isCardSearchEvent(event)) {
        searchedCards = true;
        cards = getCardsFromEvent(event);
      }
      if (isCardEligibilityRequestEvent(event)) requiresEligibility = true;
      sources.push(...getPolicySourcesFromEvent(event));
    }

    if (requiresEligibility) {
      return NextResponse.json({ requiresEligibility: true, sessionId });
    }

    if (!reply) {
      throw new Error("The agent completed without returning a text response.");
    }
    const uniqueSources = sources
      .filter(
        (source, index, matches) =>
          matches.findIndex(
            (match) =>
              match.source === source.source &&
              match.page === source.page &&
              match.text.slice(0, 120) === source.text.slice(0, 120),
          ) === index,
      )
      .slice(0, 5);
    return NextResponse.json({
      reply,
      cards: searchedCards ? cards : undefined,
      sources: uniqueSources,
      availablePolicies,
      sessionId,
    });
  } catch (error) {
    console.error("MaroPaisa chat request failed:", error);
    const errorMessage = error instanceof Error ? error.message : "";
    if (/rate limit/i.test(errorMessage)) {
      const retryDelay = errorMessage.match(/try again in\s+([\d.]+)\s*s\b/i)?.[1];
      const retryAfter = retryDelay ? String(Math.ceil(Number(retryDelay))) : undefined;
      return NextResponse.json(
        {
          error: retryAfter
            ? `The assistant is busy. Please try again in about ${retryAfter} seconds.`
            : "The assistant is temporarily busy. Please try again shortly.",
        },
        {
          status: 429,
          ...(retryAfter ? { headers: { "Retry-After": retryAfter } } : {}),
        },
      );
    }
    return NextResponse.json(
      { error: "The assistant could not complete that request. Please try again." },
      { status: 502 },
    );
  }
}
