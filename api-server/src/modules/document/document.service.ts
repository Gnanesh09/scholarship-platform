import { randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import { resolve, join } from "node:path";
import { z } from "zod";

import { prisma } from "../../database/client";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { traceOperation } from "../../observability/trace-operation";

// --------------------------------------------------
// Storage configuration
// --------------------------------------------------

const STORAGE_DIR = resolve(
  import.meta.dir,
  "../../../private-uploads",
);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const extensions: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

// --------------------------------------------------
// AI response validation schemas
// --------------------------------------------------

const evidenceSchema = z.object({
  documentType: z.string().nullable(),
  applicantName: z.string().nullable(),

  annualIncomeINR: z
    .number()
    .int()
    .nonnegative()
    .nullable(),

  academicPercentage: z
    .number()
    .min(0)
    .max(100)
    .nullable(),

  institutionName: z.string().nullable(),
  courseName: z.string().nullable(),

  issueDate: z.string().nullable(),
  expiryDate: z.string().nullable(),

  readable: z.boolean(),

  observations: z.array(z.string()).max(10),
});

const extractionSchema = z.object({
  model: z.string(),

  pageCount: z.number().int().min(1).max(5),

  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),

  durationMs: z.number().int().nonnegative(),

  reviewRequired: z.literal(true),

  pages: z
    .array(
      z.discriminatedUnion("status", [
        z.object({
          page: z.number().int().positive(),
          status: z.literal("EXTRACTED"),
          evidence: evidenceSchema,
        }),

        z.object({
          page: z.number().int().positive(),
          status: z.literal("FAILED"),
          evidence: z.null(),
        }),
      ]),
    )
    .min(1)
    .max(5),
}).refine(
  (result) =>
    result.pages.length === result.pageCount &&
    result.pages.every((page, index) => page.page === index + 1),
  {
    message: "Invalid page count or page numbering",
  },
);

export type DocumentEvidence = z.infer<typeof evidenceSchema>;

export type DocumentExtractionResult = z.infer<
  typeof extractionSchema
>;

// --------------------------------------------------
// Save uploaded document
// --------------------------------------------------

export async function saveDocument(
  organizationId: string,
  applicationId: string,
  documentType: string,
  file: Express.Multer.File,
) {
  return traceOperation("document.save", async () => {
    const application = await prisma.scholarshipApplication.findFirst({
      where: {
        id: applicationId,
        organizationId,
      },

      select: {
        status: true,

        campaign: {
          select: {
            requiredDocuments: true,
          },
        },
      },
    });

    if (!application) {
      return { kind: "NOT_FOUND" } as const;
    }

    if (
      application.status !== "SUBMITTED" &&
      application.status !== "NEEDS_INFORMATION"
    ) {
      return { kind: "INVALID_STATUS" } as const;
    }

    if (
      !application.campaign.requiredDocuments.includes(
        documentType,
      )
    ) {
      return { kind: "INVALID_DOCUMENT_TYPE" } as const;
    }

    const extension = extensions[file.mimetype];

    if (!extension) {
      return { kind: "INVALID_DOCUMENT_TYPE" } as const;
    }

    if (file.buffer.length > MAX_FILE_SIZE) {
      return { kind: "FILE_TOO_LARGE" } as const;
    }

    const storageKey = `${randomUUID()}.${extension}`;

    const sha256 = createHash("sha256")
      .update(file.buffer)
      .digest("hex");

    await mkdir(STORAGE_DIR, { recursive: true });

    const filePath = join(STORAGE_DIR, storageKey);

    await writeFile(filePath, file.buffer, {
      flag: "wx",
    });

    try {
      const document = await prisma.applicationDocument.create({
        data: {
          organizationId,
          applicationId,
          documentType,
          storageKey,
          mimeType: file.mimetype,
          sizeBytes: file.buffer.length,
          sha256,
        },

        select: {
          id: true,
          applicationId: true,
          documentType: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
        },
      });

      return {
        kind: "SUCCESS",
        data: document,
      } as const;

    } catch (error) {
      await unlink(filePath).catch(() => {
        logger.warn("Failed to clean up uploaded document");
      });

      throw error;
    }
  });
}

// --------------------------------------------------
// Extract document using FastAPI + Groq Vision
// --------------------------------------------------

export async function extractDocument(
  organizationId: string,
  applicationId: string,
  documentId: string,
) {
  return traceOperation("document.extract", async () => {

    // Step 1: Find document with tenant isolation

    const document = await traceOperation(
      "document.find",
      async () => {
        return prisma.applicationDocument.findFirst({
          where: {
            id: documentId,
            applicationId,
            organizationId,
          },

          select: {
            id: true,
            storageKey: true,
            mimeType: true,
            sha256: true,
            extractedData: true,
          },
        });
      },
    );

    if (!document) {
      return { kind: "NOT_FOUND" } as const;
    }

    // Step 2: Read document from private storage

    const content = await traceOperation(
      "document.readFile",
      async () => {
        return readFile(
          join(STORAGE_DIR, document.storageKey),
        );
      },
    );

    // Step 3: Verify file integrity

    const hash = createHash("sha256")
      .update(content)
      .digest("hex");

    if (hash !== document.sha256) {
      logger.warn(
        { documentId: document.id },
        "Document integrity verification failed",
      );

      return { kind: "INTEGRITY_FAILED" } as const;
    }

    // Step 4: Check existing extraction cache

    if (document.extractedData) {
      const cached = extractionSchema.safeParse(
        document.extractedData,
      );

      if (
        cached.success &&
        cached.data.pages.every(
          (page) => page.status === "EXTRACTED",
        )
      ) {
        return {
          kind: "SUCCESS",
          cached: true,
          data: cached.data,
        } as const;
      }
    }

    // Step 5: Call internal FastAPI document agent

    const result = await traceOperation(
      "aiEngine.documentExtraction",
      async () => {
        try {
          const response = await fetch(
            `${env.AI_ENGINE_URL}/internal/v1/documents/extract`,
            {
              method: "POST",

              headers: {
                "Content-Type": document.mimeType,
                "X-Internal-Token": env.AI_ENGINE_SECRET,
              },

              body: new Uint8Array(content),

              signal: AbortSignal.timeout(200_000),
            },
          );

          if (!response.ok) {
            logger.warn(
              {
                documentId: document.id,
                statusCode: response.status,
              },
              "AI document extraction request failed",
            );

            return null;
          }

          // Step 6: Validate AI engine response

          const parsed = extractionSchema.safeParse(
            await response.json(),
          );

          if (!parsed.success) {
            logger.warn(
              {
                documentId: document.id,
                issueCount: parsed.error.issues.length,
              },
              "Invalid AI extraction response",
            );

            return null;
          }

          return parsed.data;

        } catch (error) {
          logger.error(
            {
              documentId: document.id,

              errorName:
                error instanceof Error
                  ? error.name
                  : "UnknownError",
            },
            "AI document extraction unavailable",
          );

          return null;
        }
      },
    );

    if (!result) {
      return { kind: "EXTRACTION_FAILED" } as const;
    }

    // Step 7: Persist extracted evidence in PostgreSQL

    await traceOperation(
      "document.saveExtraction",
      async () => {
        return prisma.applicationDocument.update({
          where: {
            id: document.id,
            organizationId,
            applicationId,
          },

          data: {
            extractedData: result,
            extractedAt: new Date(),
          },

          select: {
            id: true,
          },
        });
      },
    );

    // Step 8: Return extraction result

    return {
      kind: "SUCCESS",
      cached: false,
      data: result,
    } as const;
  });
}