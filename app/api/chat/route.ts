import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Runner, stringifyContent, InMemorySessionService } from "@google/adk";
import { rootAgent } from "@/lib/agent";
import { getCardsFromEvent } from "@/lib/chat-events";

export const runtime = "nodejs";

const appName = "cardwise";
const userId = "local-user";
const sessionService = new InMemorySessionService();
const runner = new Runner({ appName, agent: rootAgent, sessionService });

type ChatRequest = {
  message?: unknown;
  sessionId?: unknown;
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

    let reply = "";
    let cards: ReturnType<typeof getCardsFromEvent> = [];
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
      const eventCards = getCardsFromEvent(event);
      if (eventCards.length) cards = eventCards;
    }

    if (!reply) {
      throw new Error("The agent completed without returning a text response.");
    }
    return NextResponse.json({ reply, cards, sessionId });
  } catch (error) {
    console.error("Credit card chat request failed:", error);
    return NextResponse.json(
      { error: "The assistant could not complete that request. Please try again." },
      { status: 502 },
    );
  }
}
