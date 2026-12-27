import { z } from "zod";

export const uuidSchema = z.string().uuid();

const moneySchema = z.string().regex(/^[1-9]\d{0,17}$/);

const incomeSchema = z.string().regex(/^(0|[1-9]\d{0,17})$/);

export const createCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),

    budgetPaise: moneySchema,

    eligibilityRules: z
      .object({
        maxAnnualIncomePaise: incomeSchema,
        minimumAcademicPercentage: z.number().min(0).max(100),
      })
      .strict(),

    requiredDocuments: z.array(z.string().trim().min(1).max(100)).max(20),

    opensAt: z.string().datetime({ offset: true }),
    closesAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .refine((data) => new Date(data.closesAt) > new Date(data.opensAt), {
    message: "Closing date must be after opening date",
    path: ["closesAt"],
  });

export const updateCampaignStatusSchema = z
  .object({
    status: z.enum(["OPEN", "CLOSED"]),
  })
  .strict();

export const submitApplicationSchema = z
  .object({
    applicantName: z.string().trim().min(2).max(150),

    applicantEmail: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),

    applicationData: z
      .object({
        annualIncomePaise: incomeSchema,
        academicPercentage: z.number().min(0).max(100),
        institutionName: z.string().trim().min(2).max(250),
        courseName: z.string().trim().min(2).max(200),
      })
      .strict(),
  })
  .strict();

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>;
