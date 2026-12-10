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
import {
  healthConditionOptions,
  insuranceGenderOptions,
  insuranceLocationOptions,
  insuranceMemberOptions,
  insuranceRecommendationSchema,
  type InsuranceHealthCondition,
} from "@/lib/insurance-recommendation";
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

type RecommendationFormStep = "eligibility" | "preferences" | "insurance" | null;
type InsuranceStage = "waiting" | "category" | "form" | "policies" | "chat" | null;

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

function InsuranceRecommendationForm({ onSubmit }: { onSubmit: () => void }) {
  const [error, setError] = useState("");
  const [healthConditions, setHealthConditions] = useState<InsuranceHealthCondition[]>([]);
  const [otherCondition, setOtherCondition] = useState("");
  const [location, setLocation] = useState("");

  function handleHealthConditionChange(
    condition: InsuranceHealthCondition,
    checked: boolean,
  ) {
    setHealthConditions((current) => {
      if (condition === "none") return checked ? ["none"] : [];
      const applicableConditions = current.filter((value) => value !== "none");
      return checked
        ? [...applicableConditions, condition]
        : applicableConditions.filter((value) => value !== condition);
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = insuranceRecommendationSchema.safeParse({
      member: formData.get("member"),
      age: Number(formData.get("age")),
      gender: formData.get("gender"),
      location: formData.get("location"),
      otherLocation: formData.get("otherLocation") ?? undefined,
      healthConditions,
      otherCondition,
    });

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Complete each field before continuing.");
      return;
    }

    setError("");
    onSubmit();
  }

  return (
    <form className="eligibility-form insurance-recommendation-form" onSubmit={handleSubmit}>
      <div className="eligibility-form-heading">
        <strong>A few details before we show the policies</strong>
        <span>These answers stay in this form and aren&apos;t sent to the assistant.</span>
      </div>
      <div className="eligibility-fields">
        <label>
          Who are you buying for?
          <select name="member" defaultValue="" required>
            <option value="" disabled>Select member</option>
            {insuranceMemberOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Age
          <select name="age" defaultValue="" required>
            <option value="" disabled>Select age</option>
            {Array.from({ length: 99 - 18 + 1 }, (_, index) => index + 18).map((age) => (
              <option value={age} key={age}>{age}</option>
            ))}
          </select>
        </label>
        <label>
          Gender
          <select name="gender" defaultValue="" required>
            <option value="" disabled>Select gender</option>
            {insuranceGenderOptions.map((option) => (
              <option value={option.value} key={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Location
          <select
            name="location"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            required
          >
            <option value="" disabled>Select city</option>
            {insuranceLocationOptions.map((location) => (
              <option value={location} key={location}>{location}</option>
            ))}
            <option value="others">Others</option>
          </select>
        </label>
        {location === "others" && (
          <label>
            Enter your location
            <input name="otherLocation" type="text" maxLength={120} required />
          </label>
        )}
        <fieldset className="insurance-health-fieldset">
          <legend>Health conditions (select all that apply)</legend>
          <div className="insurance-health-options">
            {healthConditionOptions.map((condition) => (
              <label className="insurance-condition-option" key={condition.value}>
                <input
                  type="checkbox"
                  checked={healthConditions.includes(condition.value)}
                  onChange={(event) =>
                    handleHealthConditionChange(condition.value, event.target.checked)
                  }
                />
                {condition.label}
              </label>
            ))}
          </div>
          {healthConditions.includes("others") && (
            <label className="insurance-other-condition">
              Describe the other condition
              <input
                type="text"
                value={otherCondition}
                onChange={(event) => setOtherCondition(event.target.value)}
                maxLength={120}
                required
              />
            </label>
          )}
        </fieldset>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="eligibility-submit" type="submit">
        Show available policies <span>↗</span>
      </button>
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

const insuranceProviders: Record<string, string> = {
  "health recharge": "Niva Bupa Health Insurance",
  "oriental youth eco care": "The Oriental Insurance Company",
  superstar: "Star Health and Allied Insurance",
  "reassure 3.0": "Niva Bupa Health Insurance",
  "ultimate care": "Care Health Insurance",
};

function InsuranceCatalog({
  policies,
  onViewDetails,
  onSelect,
}: {
  policies: string[];
  onViewDetails: (policy: string) => void;
  onSelect: (policy: string) => void;
}) {
  const [selectedProvider, setSelectedProvider] = useState("All providers");
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const providers = [
    "All providers",
    ...new Set(
      policies.map(
        (policy) =>
          insuranceProviders[policy.trim().toLowerCase()] ?? "Provider in policy documents",
      ),
    ),
  ];
  const visiblePolicies = policies.filter(
    (policy) =>
      selectedProvider === "All providers" ||
      (insuranceProviders[policy.trim().toLowerCase()] ?? "Provider in policy documents") ===
        selectedProvider,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isCatalogOpen && !dialog.open) dialog.showModal();
    else if (!isCatalogOpen && dialog.open) dialog.close();
  }, [isCatalogOpen]);

  function scrollCatalog(direction: -1 | 1) {
    const carousel = carouselRef.current;
    if (!carousel) return;
    carousel.scrollBy({
        left: direction * Math.max(carousel.clientWidth * 0.8, 240),
        behavior: "smooth",
    });
  }

  function renderPolicyCard(policy: string) {
    const provider = insuranceProviders[policy.trim().toLowerCase()] ?? "Provider in policy documents";

    return (
        <article className="insurance-product-card" key={policy}>
          <div className="insurance-product-top">
            <span className="insurance-provider-mark">
              {provider
                .split(" ")
                .slice(0, 2)
                .map((word) => word[0])
                .join("")}
            </span>
            <span className="insurance-catalog-status">Available</span>
          </div>
          <p className="insurance-product-provider">{provider}</p>
          <h4>{policy}</h4>
          <div className="insurance-product-metrics">
            <div>
              <span>Cover options</span>
              <strong>View policy details</strong>
            </div>
            <div>
              <span>Premium</span>
              <strong>Quote required</strong>
            </div>
          </div>
          <ul className="insurance-product-highlights">
            <li><span aria-hidden="true">✓</span> Policy documents available</li>
            <li><span aria-hidden="true">✓</span> Ask about benefits, limits and exclusions</li>
          </ul>
          <div className="insurance-product-actions">
            <button type="button" onClick={() => onViewDetails(policy)}>
              View details
            </button>
            <button className="primary" type="button" onClick={() => onSelect(policy)}>
              Select <span aria-hidden="true">→</span>
            </button>
          </div>
        </article>
    );
  }

  return (
    <section className="insurance-catalog" aria-label="Available health insurance policies">
      <header className="insurance-catalog-heading">
        <div>
          <h3>Available health insurance plans</h3>
          <p>{policies.length} plans in the indexed catalog</p>
        </div>
      </header>
      <div className="insurance-catalog-filters" role="group" aria-label="Filter by provider">
        {providers.map((provider) => (
          <button
            type="button"
            className={selectedProvider === provider ? "active" : ""}
            aria-pressed={selectedProvider === provider}
            key={provider}
            onClick={() => setSelectedProvider(provider)}
          >
            {provider}
          </button>
        ))}
      </div>
      <div className="insurance-catalog-carousel">
        <button
          className="insurance-carousel-arrow"
          type="button"
          aria-label="Show previous policies"
          onClick={() => scrollCatalog(-1)}
        >
          ‹
        </button>
        <div
          className="insurance-catalog-viewport"
          ref={carouselRef}
          role="region"
          aria-label="Available plans carousel"
          tabIndex={0}
        >
          <div className="insurance-catalog-track">
            {visiblePolicies.map(renderPolicyCard)}
          </div>
        </div>
        <button
          className="insurance-carousel-arrow"
          type="button"
          aria-label="Show more policies"
          onClick={() => scrollCatalog(1)}
        >
          ›
        </button>
      </div>
      <button
        className="insurance-catalog-show-all"
        type="button"
        onClick={() => {
          setSelectedProvider("All providers");
          setIsCatalogOpen(true);
        }}
      >
        Show all {policies.length} plans
      </button>
      <p className="insurance-catalog-note">
        Premiums, cover options and eligibility are not calculated in this catalog. Confirm a
        personalized quote and policy terms with the insurer.
      </p>
      <dialog
        className="insurance-catalog-dialog"
        ref={dialogRef}
        aria-labelledby="insurance-catalog-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          setIsCatalogOpen(false);
        }}
        onClose={() => setIsCatalogOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setIsCatalogOpen(false);
        }}
      >
        <div className="insurance-catalog-drawer">
          <header className="insurance-catalog-drawer-heading">
            <div>
              <span>POLICY CATALOG</span>
              <h2 id="insurance-catalog-dialog-title">All available plans</h2>
              <p>{policies.length} plans from the indexed policy pool</p>
            </div>
            <button
              className="insurance-catalog-close"
              type="button"
              aria-label="Close policy catalog"
              onClick={() => setIsCatalogOpen(false)}
            >
              ×
            </button>
          </header>
          <div className="insurance-catalog-filters" role="group" aria-label="Filter by provider">
            {providers.map((provider) => (
              <button
                type="button"
                className={selectedProvider === provider ? "active" : ""}
                aria-pressed={selectedProvider === provider}
                key={provider}
                onClick={() => setSelectedProvider(provider)}
              >
                {provider}
              </button>
            ))}
          </div>
          <div className="insurance-catalog-grid">
            {visiblePolicies.map(renderPolicyCard)}
          </div>
          <p className="insurance-catalog-note">
            Premiums, cover options and eligibility are not calculated in this catalog. Confirm a
            personalized quote and policy terms with the insurer.
          </p>
        </div>
      </dialog>
    </section>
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
  const [insuranceStage, setInsuranceStage] = useState<InsuranceStage>(null);
  const [availablePolicies, setAvailablePolicies] = useState<string[]>([]);
  const endOfMessages = useRef<HTMLDivElement>(null);
  const canCompose =
    Boolean(selectedDomain) &&
    (selectedDomain !== "insurance" || insuranceStage === "chat");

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
    setInsuranceStage(domain === "insurance" ? (prompt ? "chat" : "waiting") : null);
    if (prompt) void sendMessage(prompt, domain);
    else void requestAssistant("", domain, undefined, undefined, "introduction");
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
    intent?: "introduction",
  ) {
    setIsSending(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(intent ? { intent } : { message }),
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
        availablePolicies?: string[];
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

      if (intent === "introduction" && domain === "insurance") {
        setAvailablePolicies(result.availablePolicies ?? []);
        setInsuranceStage("category");
      }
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
      if (
        intent === "introduction" && domain === "insurance"
      ) {
        setInsuranceStage("chat");
      }
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  }

  function chooseInsuranceRecommendation() {
    if (insuranceStage !== "category" || isSending) return;

    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: "Recommend me policies" },
    ]);
    setInsuranceStage("form");
    setFormStep("insurance");
  }

  function handleInsuranceRecommendationSubmit() {
    setFormStep(null);
    if (availablePolicies.length) {
      setInsuranceStage("policies");
    } else {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: "There are no indexed policies to show right now. You can use Others to ask a question.",
        },
      ]);
      setInsuranceStage("chat");
    }
  }

  function chooseInsuranceOther() {
    if (
      (insuranceStage !== "category" && insuranceStage !== "policies") ||
      isSending
    ) {
      return;
    }

    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: "Others" },
    ]);
    setInsuranceStage("chat");
  }

  function chooseInsurancePolicy(policyName: string, action: "details" | "select") {
    if (insuranceStage !== "policies" || isSending) return;

    setInsuranceStage("chat");
    const prompt =
      action === "details"
        ? `Summarize the ${policyName} policy using its indexed documents. Include its benefits, cover options, limits, exclusions, and any important conditions.`
        : `I’m interested in the ${policyName} policy. Explain its key benefits, cover options, exclusions, and what I should confirm with the insurer before choosing it.`;
    void sendMessage(prompt, "insurance");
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
                setInsuranceStage(null);
                setAvailablePolicies([]);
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
                    {formStep === "eligibility"
                      ? "QUICK ELIGIBILITY CHECK"
                      : formStep === "preferences"
                        ? "CARD PREFERENCES"
                        : "INSURANCE DETAILS"}
                  </div>
                  {formStep === "eligibility" ? (
                    <EligibilityForm onSubmit={handleEligibilitySubmit} />
                  ) : formStep === "preferences" ? (
                    <CardPreferencesForm onSubmit={handlePreferencesSubmit} />
                  ) : (
                    <InsuranceRecommendationForm onSubmit={handleInsuranceRecommendationSubmit} />
                  )}
                </div>
              </div>
            )}
            {insuranceStage === "category" && (
              <div className="message-row assistant">
                <div className="message-avatar">✳</div>
                <div className="message-content">
                  <div className="message-meta">MaroPaisa <span>·</span> INSURANCE</div>
                  <div className="message-bubble assistant">What would you like to do next?</div>
                  <div className="insurance-choice-options" role="group" aria-label="Choose an insurance option">
                    <button className="insurance-choice-button primary" type="button" onClick={chooseInsuranceRecommendation}>
                      Recommend me policies
                    </button>
                    <button className="insurance-choice-button" type="button" onClick={chooseInsuranceOther}>
                      Others
                    </button>
                  </div>
                </div>
              </div>
            )}
            {insuranceStage === "policies" && (
              <div className="message-row assistant insurance-catalog-row">
                <div className="message-avatar">✳</div>
                <div className="message-content">
                  <InsuranceCatalog
                    policies={availablePolicies}
                    onViewDetails={(policy) => chooseInsurancePolicy(policy, "details")}
                    onSelect={(policy) => chooseInsurancePolicy(policy, "select")}
                  />
                  <div className="insurance-choice-options">
                    <button className="insurance-choice-button" type="button" onClick={chooseInsuranceOther}>
                      Others
                    </button>
                  </div>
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
            {messages.length === 1 && selectedDomain && canCompose && (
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
            {canCompose && (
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
