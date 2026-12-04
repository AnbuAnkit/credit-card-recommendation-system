"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { CreditCardSummary } from "@/lib/credit-cards";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  cards?: CreditCardSummary[];
};

const starterMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Hi! I can help narrow down the sample cards. What would you mainly use a card for, and do you have an annual-fee budget in mind?",
};

const suggestions = [
  "A travel card with lounge access",
  "Cashback with no annual fee",
  "A card for fuel expenses",
];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function CardResults({ cards }: { cards: CreditCardSummary[] }) {
  return (
    <div className="card-results">
      {cards.map((card, index) => (
        <article className="recommendation-card" key={card.id}>
          <div className="card-result-top">
            <span className="result-number">{String(index + 1).padStart(2, "0")}</span>
            <span className="tier-label">{card.tier}</span>
          </div>
          <h3>{card.name}</h3>
          <p className="issuer">{card.bank}</p>
          <div className="card-metrics">
            <div>
              <span>Annual fee</span>
              <strong>{card.lifetimeFree ? "Lifetime free" : formatCurrency(card.annualFee)}</strong>
            </div>
            <div>
              <span>Base rewards</span>
              <strong>{card.baseRewardRatePct}%</strong>
            </div>
          </div>
          {card.acceleratedRewardRatePct > 0 && (
            <p className="card-benefit">
              <span className="sparkle">✳</span>
              {card.acceleratedRewardRatePct}% on {card.acceleratedCategory.toLowerCase()}
            </p>
          )}
          {card.welcomeBenefit && card.welcomeBenefit !== "None" && (
            <p className="welcome-benefit">{card.welcomeBenefit}</p>
          )}
          {(card.domesticLoungeVisits > 0 || card.internationalLoungeVisits > 0) && (
            <p className="lounge-line">
              Lounge visits: {card.domesticLoungeVisits} domestic ·{" "}
              {card.internationalLoungeVisits} international / year
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([starterMessage]);
  const [draft, setDraft] = useState("");
  const [sessionId, setSessionId] = useState<string>();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const endOfMessages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  async function sendMessage(text: string) {
    const message = text.trim();
    if (!message || isSending) return;

    setError("");
    setDraft("");
    setIsSending(true);
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: message },
    ]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, sessionId }),
      });
      const result = (await response.json()) as {
        reply?: string;
        cards?: CreditCardSummary[];
        sessionId?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error ?? "The assistant could not respond.");
      if (!result.reply || !result.sessionId) throw new Error("The assistant returned an incomplete response.");

      setSessionId(result.sessionId);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.reply!,
          cards: result.cards,
        },
      ]);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="MaroPaisa home">
          <span className="brand-mark">c</span>
          <span>MaroPaisa</span>
        </a>
        <div className="topbar-right">
          <span className="prototype-badge">
            <span className="status-dot" />
            Sample data prototype
          </span>
          <div className="avatar" aria-label="Your profile">A</div>
        </div>
      </header>

      <section className="workspace">
        <aside className="intro-panel">
          <div className="eyebrow"><span /> YOUR PERSONAL CARD FINDER</div>
          <h1>Find the card<br />that fits <em>your life.</em></h1>
          <p className="intro-copy">
            Tell us what matters most. We&apos;ll look through the options and bring back a short list worth exploring.
          </p>

          <div className="steps">
            <div className="step">
              <span className="step-icon">01</span>
              <div><strong>Tell us what you need</strong><span>Travel, everyday rewards, lower fees — your call.</span></div>
            </div>
            <div className="step">
              <span className="step-icon">02</span>
              <div><strong>We check the options</strong><span>Your preferences are matched against our card sheet.</span></div>
            </div>
            <div className="step">
              <span className="step-icon">03</span>
              <div><strong>Get your top matches</strong><span>A focused shortlist, with the key details up front.</span></div>
            </div>
          </div>

          <div className="data-notice">
            <span className="notice-icon">i</span>
            <p><strong>Prototype data only.</strong> Banks, cards, and benefits in this sample are fictional and are not real offers.</p>
          </div>
          <div className="panel-foot"><span>MADE FOR BETTER CHOICES</span><span>✳</span></div>
        </aside>

        <section className="chat-panel" aria-label="Credit card recommendation chat">
          <div className="chat-heading">
            <div className="assistant-avatar">✳</div>
            <div>
              <h2>Your card guide</h2>
              <p><span className="status-dot" /> Here to help you compare</p>
            </div>
            <button
              type="button"
              className="reset-button"
              onClick={() => {
                setMessages([starterMessage]);
                setSessionId(undefined);
                setError("");
              }}
              disabled={isSending}
              title="Start a new chat"
            >
              ↻ <span>New chat</span>
            </button>
          </div>

          <div className="conversation" aria-live="polite">
            <div className="date-divider"><span>LET&apos;S GET STARTED</span></div>
            {messages.map((message) => (
              <div className={`message-row ${message.role}`} key={message.id}>
                {message.role === "assistant" && <div className="message-avatar">✳</div>}
                <div className="message-content">
                  <div className="message-meta">
                    {message.role === "assistant" ? "MaroPaisa" : "YOU"}
                    {message.role === "assistant" && <span>·</span>}
                    {message.role === "assistant" && <span>JUST NOW</span>}
                  </div>
                  <div className={`message-bubble ${message.role}`}>{message.text}</div>
                  {message.cards && message.cards.length > 0 && <CardResults cards={message.cards} />}
                  {message.cards && message.cards.length === 0 && (
                    <p className="no-results">No matching cards in the sample sheet this time. Try widening your fee or feature preferences.</p>
                  )}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="message-row assistant">
                <div className="message-avatar">✳</div>
                <div className="message-content">
                  <div className="message-meta">MaroPaisa <span>·</span> THINKING</div>
                  <div className="message-bubble assistant typing"><i /><i /><i /></div>
                </div>
              </div>
            )}
            <div ref={endOfMessages} />
          </div>

          <div className="composer-wrap">
            {messages.length === 1 && (
              <div className="suggestions">
                <span>TRY ASKING</span>
                {suggestions.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isSending}
                  >
                    {suggestion}<span>↗</span>
                  </button>
                ))}
              </div>
            )}
            {error && <p className="error-message" role="alert">{error}</p>}
            <form className="composer" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="chat-message">Your message</label>
              <textarea
                id="chat-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Tell me what you're looking for..."
                rows={1}
                maxLength={2000}
                disabled={isSending}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage(draft);
                  }
                }}
              />
              <button className="send-button" type="submit" disabled={!draft.trim() || isSending} aria-label="Send message">
                ↗
              </button>
            </form>
            <p className="composer-footnote">AI can make mistakes. This is a fictional sample dataset, not financial advice.</p>
          </div>
        </section>
      </section>
    </main>
  );
}
