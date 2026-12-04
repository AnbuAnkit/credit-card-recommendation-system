import path from "node:path";
import ExcelJS from "exceljs";
import { z } from "zod";
import { resolveCardPreferences, type CardPreferences } from "@/lib/card-preferences";
import { matchesEligibility, type EligibilityProfile } from "@/lib/eligibility";

export const searchCriteriaSchema = z.object({
  cardType: z
    .string()
    .min(1)
    .describe("The main use or type the user wants, such as travel, fuel, shopping, cashback, or general."),
  maxAnnualFee: z.number().min(0).optional().describe("Maximum annual fee in rupees."),
  annualIncome: z.number().min(0).optional().describe("User's annual income in rupees, if volunteered."),
  creditScore: z.number().min(300).max(900).optional().describe("User's credit score, if volunteered."),
  lifetimeFree: z.boolean().optional().describe("Whether the user specifically requires a lifetime-free card."),
  loungeAccess: z.boolean().optional().describe("Whether the user specifically requires lounge access."),
});

export type SearchCriteria = z.infer<typeof searchCriteriaSchema>;

export type CreditCardSummary = {
  id: string;
  name: string;
  bank: string;
  category: string;
  tier: string;
  annualFee: number;
  lifetimeFree: boolean;
  baseRewardRatePct: number;
  acceleratedCategory: string;
  acceleratedRewardRatePct: number;
  domesticLoungeVisits: number;
  internationalLoungeVisits: number;
  minAge: number;
  maxAge: number;
  minimumIncome: number;
  minimumCreditScore: number;
  employmentType: string;
  welcomeBenefit: string;
};

type CreditCard = CreditCardSummary & { searchText: string };

const headerNames = [
  "card_id",
  "card_name",
  "bank",
  "category",
  "tier",
  "annual_fee",
  "lifetime_free",
  "reward_type",
  "base_reward_rate_pct",
  "accelerated_category",
  "accelerated_reward_rate_pct",
  "domestic_lounge_visits_per_year",
  "intl_lounge_visits_per_year",
  "min_annual_income",
  "min_age",
  "max_age",
  "min_credit_score",
  "employment_type",
  "co_brand_partner",
  "welcome_benefit",
] as const;

let cardsPromise: Promise<CreditCard[]> | undefined;

function cellValue(row: ExcelJS.Row, column: number): string | number | boolean | null {
  const value = row.getCell(column).value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return null;
}

function text(value: string | number | boolean | null): string {
  return value === null ? "" : String(value).trim();
}

function number(value: string | number | boolean | null): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function loadCards(): Promise<CreditCard[]> {
  return (async () => {
    const workbook = new ExcelJS.Workbook();
    const filename =
      process.env.CREDIT_CARDS_FILE ?? path.join(process.cwd(), "credit_cards_sample.xlsx");
    await workbook.xlsx.readFile(filename);
    const worksheet = workbook.getWorksheet("credit_cards");
    if (!worksheet) {
      throw new Error('Workbook is missing the required "credit_cards" worksheet.');
    }

    const headers = new Map<string, number>();
    worksheet.getRow(1).eachCell((cell, column) => {
      headers.set(String(cell.value ?? "").trim(), column);
    });
    for (const header of headerNames) {
      if (!headers.has(header)) {
        throw new Error(`Workbook is missing the required "${header}" column.`);
      }
    }
    const get = (row: ExcelJS.Row, header: (typeof headerNames)[number]) =>
      cellValue(row, headers.get(header)!);

    const cards: CreditCard[] = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const category = text(get(row, "category"));
      const acceleratedCategory = text(get(row, "accelerated_category"));
      const rewardType = text(get(row, "reward_type"));
      const partner = text(get(row, "co_brand_partner"));
      const welcomeBenefit = text(get(row, "welcome_benefit"));
      const name = text(get(row, "card_name"));
      const card: CreditCard = {
        id: text(get(row, "card_id")),
        name,
        bank: text(get(row, "bank")),
        category,
        tier: text(get(row, "tier")),
        annualFee: number(get(row, "annual_fee")),
        lifetimeFree: number(get(row, "lifetime_free")) === 1,
        baseRewardRatePct: number(get(row, "base_reward_rate_pct")),
        acceleratedCategory,
        acceleratedRewardRatePct: number(get(row, "accelerated_reward_rate_pct")),
        domesticLoungeVisits: number(get(row, "domestic_lounge_visits_per_year")),
        internationalLoungeVisits: number(get(row, "intl_lounge_visits_per_year")),
        minAge: number(get(row, "min_age")),
        maxAge: number(get(row, "max_age")),
        minimumIncome: number(get(row, "min_annual_income")),
        minimumCreditScore: number(get(row, "min_credit_score")),
        employmentType: text(get(row, "employment_type")),
        welcomeBenefit,
        searchText: [
          name,
          category,
          acceleratedCategory,
          rewardType,
          partner,
          welcomeBenefit,
        ]
          .join(" ")
          .toLowerCase(),
      };
      cards.push(card);
    });
    if (!cards.length) throw new Error("The credit card worksheet contains no card rows.");
    return cards;
  })();
}

const typeAliases: Record<string, string[]> = {
  travel: ["travel", "flight", "hotel", "miles", "lounge"],
  fuel: ["fuel", "petrol", "gas", "fuel points"],
  shopping: ["shopping", "online", "e-commerce", "ecommerce", "retail"],
  cashback: ["cashback", "cash back", "cash"],
  lifestyle: ["lifestyle", "dining", "movie", "entertainment"],
  secured: ["secured", "credit builder", "fixed deposit", "fd"],
  rewards: ["reward", "points", "miles", "cashback"],
};

function matchesType(card: CreditCard, cardType: string): boolean {
  const query = cardType.trim().toLowerCase();
  if (!query || query === "general" || query === "any") return true;
  const terms = typeAliases[query] ?? [query];
  return terms.some((term) => card.searchText.includes(term));
}

export async function searchCreditCards(
  criteria: SearchCriteria,
  profile: EligibilityProfile,
  preferences: CardPreferences,
): Promise<{
  totalMatches: number;
  cards: CreditCardSummary[];
}> {
  const resolvedPreferences = resolveCardPreferences(preferences);
  const feeCaps = [criteria.maxAnnualFee, resolvedPreferences.maxAnnualFee].filter(
    (value): value is number => value !== undefined,
  );
  const parsedCriteria = searchCriteriaSchema.parse({
    ...criteria,
    cardType: resolvedPreferences.cardType ?? criteria.cardType,
    maxAnnualFee: feeCaps.length ? Math.min(...feeCaps) : undefined,
    lifetimeFree: criteria.lifetimeFree || resolvedPreferences.lifetimeFree,
    loungeAccess: criteria.loungeAccess || resolvedPreferences.loungeAccess,
  });
  const allCards = await (cardsPromise ??= loadCards());
  const matches = allCards.filter((card) => {
    if (!matchesType(card, parsedCriteria.cardType)) return false;
    if (!matchesEligibility(card, profile)) return false;
    if (
      parsedCriteria.maxAnnualFee !== undefined &&
      card.annualFee > parsedCriteria.maxAnnualFee
    ) {
      return false;
    }
    if (
      parsedCriteria.annualIncome !== undefined &&
      card.minimumIncome > parsedCriteria.annualIncome
    ) {
      return false;
    }
    if (
      parsedCriteria.creditScore !== undefined &&
      card.minimumCreditScore > parsedCriteria.creditScore
    ) {
      return false;
    }
    if (parsedCriteria.lifetimeFree && !card.lifetimeFree) return false;
    if (
      parsedCriteria.loungeAccess &&
      card.domesticLoungeVisits + card.internationalLoungeVisits === 0
    ) {
      return false;
    }
    return true;
  });

  matches.sort((a, b) => {
    const aScore =
      a.baseRewardRatePct +
      a.acceleratedRewardRatePct +
      Math.min(12, a.domesticLoungeVisits + a.internationalLoungeVisits) * 0.1 -
      a.annualFee / 1000;
    const bScore =
      b.baseRewardRatePct +
      b.acceleratedRewardRatePct +
      Math.min(12, b.domesticLoungeVisits + b.internationalLoungeVisits) * 0.1 -
      b.annualFee / 1000;
    return bScore - aScore || a.name.localeCompare(b.name);
  });

  return {
    totalMatches: matches.length,
    cards: matches.slice(0, 5).map(({ searchText: _searchText, ...card }) => card),
  };
}
