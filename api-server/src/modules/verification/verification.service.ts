import { z } from "zod";

import { prisma } from "../../database/client";
import { env } from "../../config/env";
import { logger } from "../../config/logger";

import { traceOperation } from "../../observability/trace-operation";

import { extractDocument } from "../document/document.service";

// --------------------------------------------------
// Application validation
// --------------------------------------------------
type VerificationEvidence = {
  documentType: string | null;
  annualIncomeINR: number | null;
  academicPercentage: number | null;
  readable: boolean;
};

type VerificationPage = {
  page: number;
  status: "EXTRACTED" | "FAILED";
  evidence: VerificationEvidence | null;
};

type VerificationDocument = {
  documentType: string;
  pages: VerificationPage[];
};

const applicationDataSchema = z.object({
  annualIncomePaise: z.string().regex(/^(0|[1-9]\d{0,17})$/),
  academicPercentage: z.number().min(0).max(100),
});

const rulesSchema = z.object({
  maxAnnualIncomePaise: z.string().regex(/^(0|[1-9]\d{0,17})$/),
  minimumAcademicPercentage: z.number().min(0).max(100),
});

// --------------------------------------------------
// AI verification response validation
// --------------------------------------------------

const comparisonSchema = z.object({
  field: z.string(),
  declared: z.string(),
  extracted: z.string(),
  matched: z.boolean(),
  documentType: z.string(),
  page: z.number().int().positive(),
});

const flagSchema = z.object({
  code: z.string(),
  documentType: z.string(),
  page: z.number().int().positive().nullable(),
});

const aiResponseSchema = z.object({
  incomeWithinLimit: z.boolean(),
  academicThresholdMet: z.boolean(),

  documentStatus: z.enum(["NOT_CHECKED", "INCOMPLETE", "COMPLETE"]),

  requiredDocumentCount: z.number().int().nonnegative(),

  missingDocuments: z.array(z.string()),
  unreadableDocuments: z.array(z.string()),
  availableDocuments: z.array(z.string()),

  comparisons: z.array(comparisonSchema),

  flags: z.array(flagSchema),
  flagCount: z.number().int().nonnegative(),

  reviewRequired: z.literal(true),

  summary: z.string().max(4000),
  summarySource: z.enum(["llm", "fallback"]),

  model: z.string().nullable(),

  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),

  durationMs: z.number().int().nonnegative(),
});

// --------------------------------------------------
// Main verification pipeline
// --------------------------------------------------

export async function previewVerification(
  organizationId: string,
  applicationId: string,
) {
  return traceOperation("verification.pipeline", async () => {
    const startedAt = performance.now();

    // Fetch application, campaign and documents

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

            documents: {
              select: {
                id: true,
                documentType: true,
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

    const rules = rulesSchema.parse(application.campaign.eligibilityRules);

    const documents: VerificationDocument[] = [];

    let extractionInputTokens = 0;
    let extractionOutputTokens = 0;
    let cachedDocuments = 0;

    // Automatically extract each uploaded document

    for (const document of application.documents) {
      try {
        const extraction = await extractDocument(
          organizationId,
          applicationId,
          document.id,
        );

        if (extraction.kind !== "SUCCESS") {
          documents.push({
            documentType: document.documentType,
            pages: [],
          });

          continue;
        }

        if (extraction.cached) {
          cachedDocuments++;
        } else {
          extractionInputTokens += extraction.data.inputTokens;
          extractionOutputTokens += extraction.data.outputTokens;
        }

        documents.push({
          documentType: document.documentType,

          pages: extraction.data.pages.map((page) => ({
            page: page.page,
            status: page.status,

            evidence: page.evidence
              ? {
                  documentType: page.evidence.documentType,

                  annualIncomeINR: page.evidence.annualIncomeINR,

                  academicPercentage: page.evidence.academicPercentage,

                  readable: page.evidence.readable,
                }
              : null,
          })),
        });
      } catch (error) {
        logger.warn(
          {
            documentId: document.id,

            errorName: error instanceof Error ? error.name : "UnknownError",
          },
          "Document processing failed",
        );

        documents.push({
          documentType: document.documentType,
          pages: [],
        });
      }
    }

    // Execute LangGraph verification workflow

    try {
      const report = await traceOperation(
        "aiEngine.verificationWorkflow",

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

                requiredDocuments: application.campaign.requiredDocuments,

                documents,
              }),

              signal: AbortSignal.timeout(50_000),
            },
          );

          if (!response.ok) {
            throw new Error("Verification workflow failed");
          }

          return aiResponseSchema.parse(await response.json());
        },
      );

      return {
        kind: "SUCCESS",

        data: {
          applicationId: application.id,

          ...report,

          processing: {
            uploadedDocuments: application.documents.length,
            cachedDocuments,

            extractionInputTokens,
            extractionOutputTokens,

            reportInputTokens: report.inputTokens,
            reportOutputTokens: report.outputTokens,

            totalReportedTokens:
              extractionInputTokens +
              extractionOutputTokens +
              report.inputTokens +
              report.outputTokens,

            totalDurationMs: Math.round(performance.now() - startedAt),
          },
        },
      } as const;
    } catch (error) {
      logger.error(
        {
          applicationId,

          errorName: error instanceof Error ? error.name : "UnknownError",
        },
        "AI verification workflow failed",
      );

      return { kind: "UPSTREAM_ERROR" } as const;
    }
  });
}
