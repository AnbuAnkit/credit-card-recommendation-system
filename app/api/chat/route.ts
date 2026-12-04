import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createEvent, Runner, stringifyContent, InMemorySessionService } from "@google/adk";
import { createRootAgent } from "@/lib/agent";
import { cardPreferencesSchema, type CardPreferences } from "@/lib/card-preferences";
import { isRecommendationRequest } from "@/lib/chat-intent";
import { getCardsFromEvent, isCardSearchEvent } from "@/lib/chat-events";
import { searchCreditCards } from "@/lib/credit-cards";
import { eligibilityProfileSchema, type EligibilityProfile } from "@/lib/eligibility";

export const runtime = "nodejs";

const appName = "cardwise";
const userId = "local-user";
const sessionService = new InMemorySessionService();

type ChatRequest = {
  message?: unknown;
  sessionId?: unknown;
  eligibilityProfile?: unknown;
  cardPreferences?: unknown;
  recommendationSearch?: unknown;
};

export async function POST(request: Request) {
  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof body.message !== "string" || !body.message.trim() || body.message.length > 2000) {
    return NextResponse.json(
      { error: "Enter a message between 1 and 2,000 characters." },
      { status: 400 },
    );
  }
  if (body.sessionId !== undefined && typeof body.sessionId !== "string") {
    return NextResponse.json({ error: "Invalid chat session." }, { status: 400 });
  }
  if (body.recommendationSearch !== undefined && typeof body.recommendationSearch !== "boolean") {
    return NextResponse.json({ error: "Invalid recommendation request." }, { status: 400 });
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
    const shouldSearchCards =
      body.recommendationSearch === true ||
      await isRecommendationRequest(body.message.trim());
    if (shouldSearchCards && (!eligibilityProfile || !cardPreferences)) {
      return NextResponse.json({
        requiresEligibility: true,
        sessionId: body.sessionId,
      });
    }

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

    if (shouldSearchCards) {
      if (!eligibilityProfile || !cardPreferences) {
        throw new Error("Recommendation search requires completed eligibility and preference forms.");
      }

      const result = await searchCreditCards(
        { cardType: "general" },
        eligibilityProfile,
        cardPreferences,
      );
      const reply = result.totalMatches === 0
        ? "I couldn't find any cards that meet both your eligibility requirements and preferences. You could try broader ranges or adjust your preferences."
        : `I found ${result.totalMatches} eligible card${result.totalMatches === 1 ? "" : "s"} matching your selected requirements and preferences. Here ${result.cards.length === 1 ? "is the best match" : `are the top ${result.cards.length} matches`}.`;

      const recommendationSession = await sessionService.getSession({
        appName,
        userId,
        sessionId,
      });
      if (!recommendationSession) {
        throw new Error("Recommendation session was not found after creation.");
      }
      const invocationId = randomUUID();
      await sessionService.appendEvent({
        session: recommendationSession,
        event: createEvent({
          author: "user",
          invocationId,
          content: { role: "user", parts: [{ text: body.message.trim() }] },
        }),
      });
      await sessionService.appendEvent({
        session: recommendationSession,
        event: createEvent({
          author: "cardwise_advisor",
          invocationId,
          content: { role: "model", parts: [{ text: reply }] },
          turnComplete: true,
        }),
      });
      return NextResponse.json({ reply, cards: result.cards, sessionId });
    }

    const runner = new Runner({
      appName,
      agent: createRootAgent(eligibilityProfile, cardPreferences),
      sessionService,
    });
    let reply = "";
    let cards: ReturnType<typeof getCardsFromEvent> = [];
    let searchedCards = false;
    for await (const event of runner.runAsync({
      userId,
      sessionId,
      newMessage: { role: "user", parts: [{ text: body.message.trim() }] },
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
    }

    if (!reply) {
      throw new Error("The agent completed without returning a text response.");
    }
    return NextResponse.json({ reply, cards: searchedCards ? cards : undefined, sessionId });
  } catch (error) {
    console.error("Credit card chat request failed:", error);
    return NextResponse.json(
      { error: "The assistant could not complete that request. Please try again." },
      { status: 502 },
    );
  }
}
