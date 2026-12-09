"use client";

import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";

export function LandingPage() {
  const router = useRouter();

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
          <button className="landing-chat-now" type="button" onClick={() => router.push("/chat")}>
            Chat now <span aria-hidden="true">↗</span>
          </button>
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
