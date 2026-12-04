"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { initialChatPromptKey } from "@/lib/chat-navigation";
import { SiteHeader } from "@/components/site-header";

const promptSuggestions = [
  "A travel card with lounge access",
  "Cashback with no annual fee",
  "A card for fuel expenses",
];

export function LandingPage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = prompt.trim();
    if (!message) return;

    try {
      sessionStorage.setItem(initialChatPromptKey, message);
    } catch {
      setError("Your browser couldn't save this prompt. Please enable session storage and try again.");
      return;
    }

    router.push("/chat");
  }

  return (
    <main className="app-shell landing-shell">
      <SiteHeader />
      <section className="landing-main">
        <div className="landing-content">
          <div className="landing-eyebrow"><span /> YOUR PERSONAL CARD FINDER</div>
          <h1 className="landing-title">Find a card that fits <em>your life.</em></h1>
          <p className="landing-copy">
            Tell us what matters most. We&apos;ll compare the options and help you find a card worth exploring.
          </p>

          <form className="landing-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="landing-prompt">What are you looking for?</label>
            <textarea
              id="landing-prompt"
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                setError("");
              }}
              placeholder="I’m looking for a card with..."
              rows={2}
              maxLength={2000}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className="landing-form-bottom">
              <span>Press Enter to start your chat</span>
              <button type="submit" className="landing-submit" disabled={!prompt.trim()} aria-label="Start chat">
                ↗
              </button>
            </div>
          </form>
          {error && <p className="error-message landing-error" role="alert">{error}</p>}

          <div className="landing-suggestions">
            <span>TRY ASKING</span>
            {promptSuggestions.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                onClick={() => {
                  setPrompt(suggestion);
                  setError("");
                }}
              >
                {suggestion}<span>↗</span>
              </button>
            ))}
          </div>

          <div className="landing-steps">
            <article>
              <span>01</span>
              <strong>Tell us what you need</strong>
              <p>Travel, everyday rewards, lower fees — your call.</p>
            </article>
            <article>
              <span>02</span>
              <strong>Compare your options</strong>
              <p>We match your preferences against our card data.</p>
            </article>
            <article>
              <span>03</span>
              <strong>Get your top matches</strong>
              <p>See a focused shortlist with key details up front.</p>
            </article>
          </div>

          <p className="landing-disclaimer">
            Sample data only. This fictional dataset is not a real offer or financial advice.
          </p>
        </div>
      </section>
    </main>
  );
}
