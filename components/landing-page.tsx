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
        </div>
      </section>
    </main>
  );
}
