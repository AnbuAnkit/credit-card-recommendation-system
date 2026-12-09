"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { CreditCardSummary } from "@/lib/credit-cards";
import {
  ageRangeOptions,
  annualIncomeRangeOptions,
  creditScoreRangeOptions,
  eligibilityProfileSchema,
  type EligibilityProfile,
} from "@/lib/eligibility";
import {
  cardPreferencesSchema,
  cardTypeOptions,
  feePreferenceOptions,
  loungeAccessOptions,
  type CardPreferences,
} from "@/lib/card-preferences";
import { initialChatPromptKey } from "@/lib/chat-navigation";
import { chatDomainLabels, chatDomains, type ChatDomain } from "@/lib/chat-domain";
import type { PolicyMatch } from "@/lib/policy-store";
import { SiteHeader } from "@/components/site-header";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  cards?: CreditCardSummary[];
  sources?: PolicyMatch[];
};

type RecommendationFormStep = "eligibility" | "preferences" | null;

const starterMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Hi! What are you looking for today?",
};

const suggestionsByDomain: Record<ChatDomain, string[]> = {
  "credit-card": [
    "Recommend a travel card with lounge access",
    "Cashback cards with no annual fee",
  ],
  insurance: [
    "What is the waiting period for pre-existing conditions?",
    "Is maternity cover included in the policy?",
  ],
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function EligibilityForm({
  onSubmit,
}: {
  onSubmit: (profile: EligibilityProfile) => void;
}) {
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = eligibilityProfileSchema.safeParse({
      ageRange: formData.get("ageRange"),
      annualIncomeRange: formData.get("annualIncomeRange"),
      employmentType: formData.get("employmentType"),
      creditScoreRange: formData.get("creditScoreRange"),
    });

    if (!result.success) {
      setError("Select an option for each field to continue.");
      return;
    }

    setError("");
    onSubmit(result.data);
  }

  return (
    <form className="eligibility-form" onSubmit={handleSubmit}>
      <div className="eligibility-form-heading">
        <strong>A quick eligibility check</strong>
        <span>Choose the ranges that fit you best. No exact figures needed.</span>
      </div>
      <div className="eligibility-fields">
        <label>
          Age range
          <select name="ageRange" defaultValue="" required>
            <option value="" disabled>Select age range</option>
            {ageRangeOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Annual income
          <select name="annualIncomeRange" defaultValue="" required>
            <option value="" disabled>Select income range</option>
            {annualIncomeRangeOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Employment type
          <select name="employmentType" defaultValue="" required>
            <option value="" disabled>Select employment type</option>
            <option value="Salaried">Salaried</option>
            <option value="Self-Employed">Self-Employed</option>
            <option value="Others">Others</option>
          </select>
        </label>
        <label>
          Credit score
          <select name="creditScoreRange" defaultValue="" required>
            <option value="" disabled>Select credit-score range</option>
            {creditScoreRangeOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="eligibility-submit" type="submit">Find my best match <span>↗</span></button>
      <p className="eligibility-note">Your ranges are only used to filter this fictional sample dataset.</p>
    </form>
  );
}

function CardPreferencesForm({
  onSubmit,
}: {
  onSubmit: (preferences: CardPreferences) => void;
}) {
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = cardPreferencesSchema.safeParse({
      cardType: formData.get("cardType"),
      feePreference: formData.get("feePreference"),
      loungeAccess: formData.get("loungeAccess"),
    });

    if (!result.success) {
      setError("Choose an option for each preference to continue.");
      return;
    }

    setError("");
    onSubmit(result.data);
  }

  return (
    <form className="eligibility-form" onSubmit={handleSubmit}>
      <div className="eligibility-form-heading">
        <strong>What matters most in your card?</strong>
        <span>Choose your preferences and I’ll find up to five eligible matches.</span>
      </div>
      <div className="eligibility-fields">
        <label>
          Card type
          <select name="cardType" defaultValue="" required>
            <option value="" disabled>Select a card type</option>
            {cardTypeOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Annual fee preference
          <select name="feePreference" defaultValue="" required>
            <option value="" disabled>Select a fee preference</option>
            {feePreferenceOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Lounge access
          <select name="loungeAccess" defaultValue="" required>
            <option value="" disabled>Select lounge preference</option>
            {loungeAccessOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="eligibility-submit" type="submit">Find eligible cards <span>↗</span></button>
    </form>
  );
}

function CardResults({ cards }: { cards: CreditCardSummary[] }) {
  const tierClasses: Record<string, string> = {
    "super premium": "tier-super-premium",
    premium: "tier-premium",
    mid: "tier-mid",
    entry: "tier-entry",
  };

  return (
    <div className="card-results">
      {cards.map((card, index) => (
        <article
          className={`recommendation-card ${tierClasses[card.tier.trim().toLowerCase()] ?? ""}`}
          key={card.id}
        >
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
          <p className="card-eligibility">
            Eligible: ages {card.minAge}–{card.maxAge} ·{" "}
            {card.minimumIncome ? `income from ${formatCurrency(card.minimumIncome)}` : "no income minimum"} ·{" "}
            {card.minimumCreditScore ? `score ${card.minimumCreditScore}+` : "no score minimum"} ·{" "}
            {card.employmentType}
          </p>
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
  const [selectedDomain, setSelectedDomain] = useState<ChatDomain>();
  const [sessionId, setSessionId] = useState<string>();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [eligibilityProfile, setEligibilityProfile] = useState<EligibilityProfile>();
  const [cardPreferences, setCardPreferences] = useState<CardPreferences>();
  const [pendingPrompt, setPendingPrompt] = useState("");
  const [formStep, setFormStep] = useState<RecommendationFormStep>(null);
  const endOfMessages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  useEffect(() => {
    let initialPrompt: string | null;
    try {
      initialPrompt = sessionStorage.getItem(initialChatPromptKey);
      if (initialPrompt) sessionStorage.removeItem(initialChatPromptKey);
    } catch {
      setError("Your browser couldn't retrieve the prompt. Please return to the home page and try again.");
      return;
    }

    if (initialPrompt) setPendingPrompt(initialPrompt);
  }, []);

  function chooseDomain(domain: ChatDomain) {
    if (selectedDomain || isSending) return;

    setSelectedDomain(domain);
    setError("");
    const prompt = pendingPrompt;
    setPendingPrompt("");
    if (prompt) void sendMessage(prompt, domain);
  }

  function sendMessage(text: string, domain = selectedDomain) {
    const message = text.trim();
    if (!message || isSending || formStep) return;
    if (!domain) {
      setError("Choose Insurance or Credit Card before sending a message.");
      return;
    }

    setError("");
    setDraft("");
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: message },
    ]);

    void requestAssistant(message, domain, eligibilityProfile, cardPreferences);
  }

  async function requestAssistant(
    message: string,
    domain: ChatDomain,
    profile?: EligibilityProfile,
    preferences?: CardPreferences,
  ) {
    setIsSending(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          domain,
          sessionId,
          ...(profile ? { eligibilityProfile: profile } : {}),
          ...(preferences ? { cardPreferences: preferences } : {}),
        }),
      });
      const result = (await response.json()) as {
        reply?: string;
        cards?: CreditCardSummary[];
        sources?: PolicyMatch[];
        sessionId?: string;
        requiresEligibility?: boolean;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error ?? "The assistant could not respond.");
      if (result.requiresEligibility) {
        if (result.sessionId) setSessionId(result.sessionId);
        setPendingPrompt(message);
        setFormStep("eligibility");
        return;
      }
      if (!result.reply || !result.sessionId) throw new Error("The assistant returned an incomplete response.");

      setSessionId(result.sessionId);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.reply!,
          cards: result.cards,
          sources: result.sources,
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

  function handleEligibilitySubmit(profile: EligibilityProfile) {
    setEligibilityProfile(profile);
    setFormStep("preferences");
  }

  function handlePreferencesSubmit(preferences: CardPreferences) {
    if (!pendingPrompt || !eligibilityProfile || !selectedDomain) {
      setError("Please start a new recommendation before submitting preferences.");
      setFormStep(null);
      return;
    }

    setCardPreferences(preferences);
    setPendingPrompt("");
    setFormStep(null);
    void requestAssistant(pendingPrompt, selectedDomain, eligibilityProfile, preferences);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  return (
    <main className="app-shell">
      <SiteHeader />
      <section className="workspace chat-workspace">
        <section className="chat-panel" aria-label="Credit card and insurance assistant chat">
          <div className="chat-heading">
            <div className="assistant-avatar">✳</div>
            <div>
              <h2>Your MaroPaisa guide</h2>
              <p><span className="status-dot" /> Credit cards and insurance policies</p>
            </div>
            <button
              type="button"
              className="reset-button"
              onClick={() => {
                setMessages([starterMessage]);
                setSelectedDomain(undefined);
                setSessionId(undefined);
                setEligibilityProfile(undefined);
                setCardPreferences(undefined);
                setPendingPrompt("");
                setFormStep(null);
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
                  <div className={`message-bubble ${message.role}`}>
                    {message.role === "assistant" ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ children, ...props }) => (
                            <div className="markdown-table-wrap">
                              <table {...props}>{children}</table>
                            </div>
                          ),
                        }}
                      >
                        {message.text}
                      </ReactMarkdown>
                    ) : (
                      message.text
                    )}
                  </div>
                  {message.id === starterMessage.id && !selectedDomain && (
                    <div className="chat-domain-options" role="group" aria-label="Choose what you need help with">
                      {chatDomains.map((domain) => (
                        <button
                          type="button"
                          className="chat-domain-button"
                          key={domain}
                          onClick={() => chooseDomain(domain)}
                          disabled={isSending}
                        >
                          {chatDomainLabels[domain]}
                        </button>
                      ))}
                    </div>
                  )}
                  {message.id === starterMessage.id && selectedDomain && (
                    <p className="chat-domain-selected">
                      {chatDomainLabels[selectedDomain]} selected. Ask away!
                    </p>
                  )}
                  {message.cards && message.cards.length > 0 && <CardResults cards={message.cards} />}
                  {message.cards && message.cards.length === 0 && (
                    <p className="no-results">No card matched all of your selected eligibility ranges and preferences. Try broader ranges or different card preferences.</p>
                  )}
                  {message.sources && message.sources.length > 0 && (
                    <details className="policy-sources">
                      <summary>
                        {message.sources.length} policy source{message.sources.length === 1 ? "" : "s"}
                      </summary>
                      <ul>
                        {message.sources.map((source, index) => (
                          <li key={`${source.source}-${source.page}-${index}`}>
                            <span>
                              {source.source}
                              {source.page > 0 ? ` · Page ${source.page}` : ""}
                            </span>
                            <p>
                              {source.text.length > 260
                                ? `${source.text.slice(0, 260).trimEnd()}…`
                                : source.text}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </div>
            ))}
            {formStep && (
              <div className="message-row assistant">
                <div className="message-avatar">✳</div>
                <div className="message-content eligibility-content">
                  <div className="message-meta">
                    MaroPaisa <span>·</span>
                    {formStep === "eligibility" ? "QUICK ELIGIBILITY CHECK" : "CARD PREFERENCES"}
                  </div>
                  {formStep === "eligibility" ? (
                    <EligibilityForm onSubmit={handleEligibilitySubmit} />
                  ) : (
                    <CardPreferencesForm onSubmit={handlePreferencesSubmit} />
                  )}
                </div>
              </div>
            )}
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
            {messages.length === 1 && selectedDomain && (
              <div className="suggestions">
                <span>TRY ASKING</span>
                {suggestionsByDomain[selectedDomain].map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isSending || Boolean(formStep)}
                  >
                    {suggestion}<span>↗</span>
                  </button>
                ))}
              </div>
            )}
            {error && <p className="error-message" role="alert">{error}</p>}
            {selectedDomain && (
              <form className="composer" onSubmit={handleSubmit}>
                <label className="sr-only" htmlFor="chat-message">Your message</label>
                <textarea
                  id="chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Ask about ${selectedDomain === "insurance" ? "insurance" : "credit cards"}...`}
                  rows={1}
                  maxLength={2000}
                  disabled={isSending || Boolean(formStep)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void sendMessage(draft);
                    }
                  }}
                />
                <button className="send-button" type="submit" disabled={!draft.trim() || isSending || Boolean(formStep)} aria-label="Send message">
                  ↗
                </button>
              </form>
            )}
            <p className="composer-footnote">Card data is fictional. Policy answers are document-based, not insurance or financial advice.</p>
          </div>
        </section>
      </section>
    </main>
  );
}
