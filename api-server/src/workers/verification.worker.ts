import { randomUUID } from "node:crypto";

import { prisma } from "../database/client";
import { logger } from "../config/logger";

import { previewVerification } from "../modules/verification/verification.service";

const POLL_INTERVAL = 2000;
const LEASE_DURATION = 120_000;
const HEARTBEAT_INTERVAL = 30_000;

let running = true;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

// --------------------------------------------------
// Claim a queued or abandoned job
// --------------------------------------------------

async function claimJob() {
  const now = new Date();
  const lockToken = randomUUID();

  const eligible = {
    OR: [
      {
        status: "QUEUED" as const,
        availableAt: { lte: now },
      },
      {
        status: "PROCESSING" as const,
        lockedUntil: { lt: now },
      },
    ],
  };

  const job = await prisma.verificationJob.findFirst({
    where: eligible,

    orderBy: {
      createdAt: "asc",
    },
  });

  if (!job) {
    return null;
  }

  if (job.attempts >= job.maxAttempts) {
    await prisma.$transaction(async (tx) => {
      const expired = await tx.verificationJob.updateMany({
        where: {
          id: job.id,
          ...eligible,
          attempts: job.attempts,
        },

        data: {
          status: "FAILED",
          errorCode: "RETRY_LIMIT_EXCEEDED",
          completedAt: new Date(),
          lockedUntil: null,
          lockToken: null,
        },
      });

      if (expired.count === 1) {
        await tx.scholarshipApplication.updateMany({
          where: {
            id: job.applicationId,
            organizationId: job.organizationId,
            status: "VERIFYING",
          },

          data: {
            status: "REVIEW_REQUIRED",
          },
        });
      }
    });

    return null;
  }

  const claimed = await prisma.verificationJob.updateMany({
    where: {
      id: job.id,
      attempts: job.attempts,
      ...eligible,
    },

    data: {
      status: "PROCESSING",
      lockToken,

      attempts: {
        increment: 1,
      },

      startedAt: now,

      lockedUntil: new Date(Date.now() + LEASE_DURATION),

      errorCode: null,
    },
  });

  if (claimed.count !== 1) {
    return null;
  }

  return {
    ...job,
    lockToken,
    attempts: job.attempts + 1,
  };
}

// --------------------------------------------------
// Process a verification job
// --------------------------------------------------

async function processJob(
  job: NonNullable<Awaited<ReturnType<typeof claimJob>>>,
) {
  const startedAt = performance.now();

  logger.info(
    {
      jobId: job.id,
      attempt: job.attempts,
    },
    "Verification job started",
  );

  const ownership = {
    id: job.id,
    organizationId: job.organizationId,
    lockToken: job.lockToken,
    status: "PROCESSING" as const,
  };

  // Renew ownership while AI processing is running.

  const heartbeat = setInterval(() => {
    void prisma.verificationJob
      .updateMany({
        where: ownership,

        data: {
          lockedUntil: new Date(Date.now() + LEASE_DURATION),
        },
      })
      .catch(() => {
        logger.warn(
          {
            jobId: job.id,
          },
          "Verification heartbeat failed",
        );
      });
  }, HEARTBEAT_INTERVAL);

  try {
    const result = await previewVerification(
      job.organizationId,
      job.applicationId,
    );

    if (result.kind !== "SUCCESS") {
      throw new Error("VERIFICATION_FAILED");
    }

    const durationMs = Math.round(performance.now() - startedAt);

    const completed = await prisma.$transaction(async (tx) => {
      const updated = await tx.verificationJob.updateMany({
        where: ownership,

        data: {
          status: "COMPLETED",
          report: result.data,
          durationMs,
          completedAt: new Date(),
          lockedUntil: null,
          lockToken: null,
        },
      });

      if (updated.count !== 1) {
        return false;
      }

      await tx.scholarshipApplication.updateMany({
        where: {
          id: job.applicationId,
          organizationId: job.organizationId,
          status: "VERIFYING",
        },

        data: {
          status: "REVIEW_REQUIRED",
        },
      });

      return true;
    });

    if (completed) {
      logger.info(
        {
          jobId: job.id,
          durationMs,
        },
        "Verification job completed",
      );
    }
  } catch (error) {
    const retry = job.attempts < job.maxAttempts;

    const retryDelay = 5000 * 2 ** (job.attempts - 1);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.verificationJob.updateMany({
        where: ownership,

        data: {
          status: retry ? "QUEUED" : "FAILED",

          errorCode: "VERIFICATION_FAILED",

          availableAt: new Date(Date.now() + retryDelay),

          completedAt: retry ? null : new Date(),

          lockToken: null,
          lockedUntil: null,
        },
      });

      if (updated.count === 1 && !retry) {
        await tx.scholarshipApplication.updateMany({
          where: {
            id: job.applicationId,
            organizationId: job.organizationId,
            status: "VERIFYING",
          },

          data: {
            status: "REVIEW_REQUIRED",
          },
        });
      }
    });

    logger.error(
      {
        jobId: job.id,
        attempt: job.attempts,
        retryScheduled: retry,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Verification job failed",
    );
  } finally {
    clearInterval(heartbeat);
  }
}

// --------------------------------------------------
// Worker execution loop
// --------------------------------------------------

async function startWorker() {
  logger.info("Verification worker started");

  while (running) {
    try {
      const job = await claimJob();

      if (!job) {
        await sleep(POLL_INTERVAL);
        continue;
      }

      await processJob(job);
    } catch {
      logger.error("Verification worker loop failed");

      await sleep(POLL_INTERVAL);
    }
  }

  await prisma.$disconnect();

  logger.info("Verification worker stopped");
}

// --------------------------------------------------
// Graceful shutdown
// --------------------------------------------------

process.on("SIGINT", () => {
  running = false;
});

process.on("SIGTERM", () => {
  running = false;
});

void startWorker();
