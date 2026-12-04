import { z } from "zod";

const ageRangeSchema = z.enum([
  "18-20",
  "21-24",
  "25-34",
  "35-44",
  "45-54",
  "55-60",
  "61-65",
  "66-70",
  "71-plus",
]);

const annualIncomeRangeSchema = z.enum([
  "under-1-lakh",
  "1-3-lakh",
  "3-5-lakh",
  "5-10-lakh",
  "10-20-lakh",
  "20-40-lakh",
  "40-lakh-plus",
]);

const creditScoreRangeSchema = z.enum([
  "300-549",
  "550-599",
  "600-649",
  "650-699",
  "700-749",
  "750-799",
  "800-900",
]);

export const eligibilityProfileSchema = z.object({
  ageRange: ageRangeSchema,
  annualIncomeRange: annualIncomeRangeSchema,
  employmentType: z.enum(["Salaried", "Self-Employed", "Others"]),
  creditScoreRange: creditScoreRangeSchema,
});

export type EligibilityProfile = z.infer<typeof eligibilityProfileSchema>;

type AgeRangeOption = {
  value: EligibilityProfile["ageRange"];
  label: string;
  minimum: number;
  maximum: number;
};

type IncomeRangeOption = {
  value: EligibilityProfile["annualIncomeRange"];
  label: string;
  minimum: number;
};

type CreditScoreRangeOption = {
  value: EligibilityProfile["creditScoreRange"];
  label: string;
  minimum: number;
};

export const ageRangeOptions = [
  { value: "18-20", label: "18–20", minimum: 18, maximum: 20 },
  { value: "21-24", label: "21–24", minimum: 21, maximum: 24 },
  { value: "25-34", label: "25–34", minimum: 25, maximum: 34 },
  { value: "35-44", label: "35–44", minimum: 35, maximum: 44 },
  { value: "45-54", label: "45–54", minimum: 45, maximum: 54 },
  { value: "55-60", label: "55–60", minimum: 55, maximum: 60 },
  { value: "61-65", label: "61–65", minimum: 61, maximum: 65 },
  { value: "66-70", label: "66–70", minimum: 66, maximum: 70 },
  { value: "71-plus", label: "71+", minimum: 71, maximum: 120 },
] as const satisfies readonly AgeRangeOption[];

export const annualIncomeRangeOptions = [
  { value: "under-1-lakh", label: "Under ₹1 lakh", minimum: 0 },
  { value: "1-3-lakh", label: "₹1–3 lakh", minimum: 100_000 },
  { value: "3-5-lakh", label: "₹3–5 lakh", minimum: 300_000 },
  { value: "5-10-lakh", label: "₹5–10 lakh", minimum: 500_000 },
  { value: "10-20-lakh", label: "₹10–20 lakh", minimum: 1_000_000 },
  { value: "20-40-lakh", label: "₹20–40 lakh", minimum: 2_000_000 },
  { value: "40-lakh-plus", label: "₹40 lakh+", minimum: 4_000_000 },
] as const satisfies readonly IncomeRangeOption[];

export const creditScoreRangeOptions = [
  { value: "300-549", label: "300–549", minimum: 300 },
  { value: "550-599", label: "550–599", minimum: 550 },
  { value: "600-649", label: "600–649", minimum: 600 },
  { value: "650-699", label: "650–699", minimum: 650 },
  { value: "700-749", label: "700–749", minimum: 700 },
  { value: "750-799", label: "750–799", minimum: 750 },
  { value: "800-900", label: "800–900", minimum: 800 },
] as const satisfies readonly CreditScoreRangeOption[];

export function getEligibilityBounds(profile: EligibilityProfile) {
  const ageRange = ageRangeOptions.find(({ value }) => value === profile.ageRange);
  const annualIncomeRange = annualIncomeRangeOptions.find(
    ({ value }) => value === profile.annualIncomeRange,
  );
  const creditScoreRange = creditScoreRangeOptions.find(
    ({ value }) => value === profile.creditScoreRange,
  );

  if (!ageRange || !annualIncomeRange || !creditScoreRange) {
    throw new Error("Eligibility profile contains an unsupported range.");
  }

  return {
    age: { minimum: ageRange.minimum, maximum: ageRange.maximum },
    annualIncome: annualIncomeRange.minimum,
    creditScore: creditScoreRange.minimum,
    employmentType: profile.employmentType,
  };
}

export function matchesEligibility(
  card: {
    minAge: number;
    maxAge: number;
    minimumIncome: number;
    minimumCreditScore: number;
    employmentType: string;
  },
  profile: EligibilityProfile,
): boolean {
  const eligibility = getEligibilityBounds(profile);
  const cardEmploymentType = card.employmentType.trim().toLowerCase();

  const employmentMatches =
    cardEmploymentType === "any" ||
    (profile.employmentType !== "Others" &&
      (cardEmploymentType === "salaried or self-employed" ||
        cardEmploymentType === profile.employmentType.toLowerCase()));

  return (
    eligibility.age.minimum >= card.minAge &&
    eligibility.age.maximum <= card.maxAge &&
    eligibility.annualIncome >= card.minimumIncome &&
    eligibility.creditScore >= card.minimumCreditScore &&
    employmentMatches
  );
}
