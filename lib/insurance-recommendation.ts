import { z } from "zod";

export const insuranceMemberOptions = [
  { value: "self", label: "Self" },
  { value: "others", label: "Others" },
] as const;

export const insuranceGenderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "others", label: "Others" },
] as const;

export const insuranceLocationOptions = [
  "Delhi",
  "Mumbai",
  "Pune",
  "Bangalore",
  "Hyderabad",
  "Gurugram",
  "Noida",
] as const;

const healthConditionValues = [
  "diabetes",
  "heart-disease",
  "blood-pressure",
  "thyroid",
  "asthma",
  "others",
  "none",
] as const;

export type InsuranceHealthCondition = (typeof healthConditionValues)[number];

export const healthConditionOptions: {
  value: InsuranceHealthCondition;
  label: string;
}[] = [
  { value: "diabetes", label: "Diabetes" },
  { value: "heart-disease", label: "Heart disease" },
  { value: "blood-pressure", label: "Blood pressure" },
  { value: "thyroid", label: "Thyroid" },
  { value: "asthma", label: "Asthma" },
  { value: "others", label: "Others" },
  { value: "none", label: "None of these" },
];

export const insuranceRecommendationSchema = z
  .object({
    member: z.enum(["self", "others"]),
    age: z.number().int().min(18).max(99),
    gender: z.enum(["male", "female", "others"]),
    location: z.union([z.enum(insuranceLocationOptions), z.literal("others")]),
    otherLocation: z.string().optional(),
    healthConditions: z.array(z.enum(healthConditionValues)).min(1),
    otherCondition: z.string().optional(),
  })
  .superRefine((details, context) => {
    const hasOtherCondition = details.healthConditions.includes("others");
    const hasNone = details.healthConditions.includes("none");

    if (hasNone && details.healthConditions.length > 1) {
      context.addIssue({
        code: "custom",
        path: ["healthConditions"],
        message: "Choose “None of these” by itself, or select the applicable conditions.",
      });
    }
    if (hasOtherCondition && !details.otherCondition?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["otherCondition"],
        message: "Describe the other health condition.",
      });
    }
    if (details.location === "others" && !details.otherLocation?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["otherLocation"],
        message: "Enter your location.",
      });
    }
  });
