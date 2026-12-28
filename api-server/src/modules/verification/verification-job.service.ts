import { prisma } from "../../database/client";

import { traceOperation } from "../../observability/trace-operation";

// --------------------------------------------------
// Create verification job
// --------------------------------------------------

export async function createVerificationJob(
  organizationId: string,
  applicationId: string,
  requestedById: string,
) {
  return traceOperation("verificationJob.create", async () => {
    return prisma.$transaction(async (tx) => {
      const application = await tx.scholarshipApplication.findFirst({
        where: {
          id: applicationId,
          organizationId,
        },

        select: {
          id: true,
          status: true,
        },
      });

      if (!application) {
        return { kind: "NOT_FOUND" } as const;
      }

      if (application.status === "VERIFYING") {
        const existing = await tx.verificationJob.findFirst({
          where: {
            applicationId,
            organizationId,

            status: {
              in: ["QUEUED", "PROCESSING"],
            },
          },

          select: {
            id: true,
            status: true,
            createdAt: true,
          },
        });

        if (existing) {
          return {
            kind: "EXISTING",
            data: existing,
          } as const;
        }
      }

      const updated = await tx.scholarshipApplication.updateMany({
        where: {
          id: applicationId,
          organizationId,

          status: {
            in: ["SUBMITTED", "REVIEW_REQUIRED", "NEEDS_INFORMATION"],
          },
        },

        data: {
          status: "VERIFYING",
        },
      });

      if (updated.count !== 1) {
        return { kind: "INVALID_STATUS" } as const;
      }

      const job = await tx.verificationJob.create({
        data: {
          organizationId,
          applicationId,
          requestedById,
          status: "QUEUED",
        },

        select: {
          id: true,
          applicationId: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        kind: "SUCCESS",
        data: job,
      } as const;
    });
  });
}

// --------------------------------------------------
// Retrieve verification job
// --------------------------------------------------

export async function getVerificationJob(
  organizationId: string,
  jobId: string,
) {
  return traceOperation("verificationJob.get", async () => {
    return prisma.verificationJob.findFirst({
      where: {
        id: jobId,
        organizationId,
      },

      select: {
        id: true,
        applicationId: true,
        status: true,

        attempts: true,
        maxAttempts: true,

        report: true,
        errorCode: true,
        durationMs: true,

        createdAt: true,
        startedAt: true,
        completedAt: true,
      },
    });
  });
}

// --------------------------------------------------
// List verification history
// --------------------------------------------------

export async function listVerificationJobs(
  organizationId: string,
  applicationId: string,
) {
  return traceOperation("verificationJob.list", async () => {
    return prisma.verificationJob.findMany({
      where: {
        organizationId,
        applicationId,
      },

      select: {
        id: true,
        status: true,
        attempts: true,
        durationMs: true,
        errorCode: true,
        createdAt: true,
        completedAt: true,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 50,
    });
  });
}
