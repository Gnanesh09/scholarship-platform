import { z } from "zod";

import { prisma } from "../../database/client";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { traceOperation } from "../../observability/trace-operation";

const applicationDataSchema = z.object({
  annualIncomePaise: z.string().regex(/^(0|[1-9]\d{0,17})$/),
  academicPercentage: z.number().min(0).max(100),
});

const rulesSchema = z.object({
  maxAnnualIncomePaise: z.string().regex(/^(0|[1-9]\d{0,17})$/),
  minimumAcademicPercentage: z.number().min(0).max(100),
});

const aiResponseSchema = z.object({
  incomeWithinLimit: z.boolean(),
  academicThresholdMet: z.boolean(),

  documentStatus: z.literal("NOT_CHECKED"),
  requiredDocumentCount: z.number().int().nonnegative(),
  reviewRequired: z.literal(true),

  summary: z.string().max(4000),
  summarySource: z.enum(["llm", "fallback"]),
  model: z.string().nullable(),

  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
});

export async function previewVerification(
  organizationId: string,
  applicationId: string,
) {
  const application = await traceOperation(
    "verification.getApplication",
    async () => {
      return prisma.scholarshipApplication.findFirst({
        where: {
          id: applicationId,
          organizationId,
        },

        select: {
          id: true,
          applicationData: true,

          campaign: {
            select: {
              eligibilityRules: true,
              requiredDocuments: true,
            },
          },
        },
      });
    },
  );

  if (!application) {
    return { kind: "NOT_FOUND" } as const;
  }

  const applicationData = applicationDataSchema.parse(
    application.applicationData,
  );

  const rules = rulesSchema.parse(
    application.campaign.eligibilityRules,
  );

  try {
    const report = await traceOperation(
      "aiEngine.verificationPreview",
      async () => {
        const response = await fetch(
          `${env.AI_ENGINE_URL}/internal/v1/verification/preview`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              "X-Internal-Token": env.AI_ENGINE_SECRET,
            },

            body: JSON.stringify({
              ...applicationData,
              ...rules,

              requiredDocumentCount:
                application.campaign.requiredDocuments.length,
            }),

            signal: AbortSignal.timeout(30_000),
          },
        );

        if (!response.ok) {
          throw new Error("AI engine request failed");
        }

        return aiResponseSchema.parse(
          await response.json(),
        );
      },
    );

    return {
      kind: "SUCCESS",
      data: {
        applicationId: application.id,
        ...report,
      },
    } as const;

  } catch (error) {
    logger.warn({
      errorName: error instanceof Error
        ? error.name
        : "UnknownError",
    }, "AI engine unavailable");

    return { kind: "UPSTREAM_ERROR" } as const;
  }
}