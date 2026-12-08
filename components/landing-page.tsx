"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { initialChatPromptKey } from "@/lib/chat-navigation";
import { SiteHeader } from "@/components/site-header";

const promptSuggestions = [
  "Recommend a travel card with lounge access",
  "What is the waiting period for pre-existing conditions?",
  "Is maternity cover included in my policy?",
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
          <div className="landing-eyebrow"><span /> YOUR PERSONAL FINANCE GUIDE</div>
          <h1 className="landing-title">Ask about cards <em>or coverage.</em></h1>
          <p className="landing-copy">
            Explore credit cards from our sample data or get answers grounded in the indexed insurance policies.
          </p>

          <form className="landing-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="landing-prompt">Ask about credit cards or insurance</label>
            <textarea
              id="landing-prompt"
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                setError("");
              }}
              placeholder="Ask about cards, rewards, coverage, or claims..."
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
              <strong>Get grounded answers</strong>
              <p>We search the relevant card data or policy documents.</p>
            </article>
            <article>
              <span>03</span>
              <strong>See sources and matches</strong>
              <p>Review card details or policy citations for your question.</p>
            </article>
          </div>

          <p className="landing-disclaimer">
            Card data is fictional. Policy answers come from indexed documents and are not insurance advice.
          </p>
        </div>
      </section>
    </main>
  );
}
