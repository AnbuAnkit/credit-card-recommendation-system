import { z } from "zod";

export const cardPreferencesSchema = z.object({
  cardType: z.enum([
    "any",
    "travel",
    "fuel",
    "shopping",
    "cashback",
    "lifestyle",
    "rewards",
    "dining",
    "secured",
  ]),
  feePreference: z.enum([
    "any",
    "lifetime-free",
    "up-to-1000",
    "up-to-3000",
    "up-to-5000",
    "up-to-10000",
    "up-to-16000",
  ]),
  loungeAccess: z.enum(["any", "required"]),
});

export type CardPreferences = z.infer<typeof cardPreferencesSchema>;

export const cardTypeOptions = [
  { value: "any", label: "No preference" },
  { value: "travel", label: "Travel" },
  { value: "fuel", label: "Fuel" },
  { value: "shopping", label: "Shopping" },
  { value: "cashback", label: "Cashback" },
  { value: "lifestyle", label: "Lifestyle" },
  { value: "rewards", label: "Rewards" },
  { value: "dining", label: "Dining" },
  { value: "secured", label: "Secured" },
] as const;

type FeePreferenceOption = {
  value: CardPreferences["feePreference"];
  label: string;
  maximumAnnualFee: number | undefined;
};

export const feePreferenceOptions = [
  { value: "any", label: "No preference", maximumAnnualFee: undefined },
  { value: "lifetime-free", label: "Lifetime free only", maximumAnnualFee: undefined },
  { value: "up-to-1000", label: "Up to ₹1,000", maximumAnnualFee: 1_000 },
  { value: "up-to-3000", label: "Up to ₹3,000", maximumAnnualFee: 3_000 },
  { value: "up-to-5000", label: "Up to ₹5,000", maximumAnnualFee: 5_000 },
  { value: "up-to-10000", label: "Up to ₹10,000", maximumAnnualFee: 10_000 },
  { value: "up-to-16000", label: "Up to ₹16,000", maximumAnnualFee: 16_000 },
] as const satisfies readonly FeePreferenceOption[];

export const loungeAccessOptions = [
  { value: "any", label: "No preference" },
  { value: "required", label: "Lounge access required" },
] as const;

export function resolveCardPreferences(preferences: CardPreferences) {
  const feePreference = feePreferenceOptions.find(
    ({ value }) => value === preferences.feePreference,
  );
  if (!feePreference) throw new Error("Card preferences contain an unsupported fee range.");

  return {
    cardType: preferences.cardType === "any" ? undefined : preferences.cardType,
    maxAnnualFee: feePreference.maximumAnnualFee,
    lifetimeFree: preferences.feePreference === "lifetime-free",
    loungeAccess: preferences.loungeAccess === "required",
  };
}
