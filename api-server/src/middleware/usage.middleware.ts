import type { RequestHandler } from "express";

import { prisma } from "../database/client";
import { logger } from "../config/logger";

const MAX_PENDING_WRITES = 256;
const pendingWrites = new Set<Promise<void>>();

export async function flushUsageWrites() {
  await Promise.allSettled([...pendingWrites]);
}

export const usageMiddleware: RequestHandler = (req, res, next) => {
  const startedAt = performance.now();

  res.once("finish", () => {
    const client = res.locals.apiClient;

    // Only track authenticated API clients.
    if (!client) {
      return;
    }

    if (pendingWrites.size >= MAX_PENDING_WRITES) {
      logger.warn("Usage tracking capacity exceeded");
      return;
    }

    const write = prisma.apiUsageEvent
      .create({
        data: {
          organizationId: client.organizationId,
          apiKeyId: client.apiKeyId,

          requestId: res.locals.requestId,
          traceId: res.locals.traceId,

          method: req.method,
          route: res.locals.metricRoute ?? "unknown",
          statusCode: res.statusCode,

          durationMs: Math.round(performance.now() - startedAt),
        },
      })
      .then(() => {})
      .catch(() => {
        logger.error(
          {
            requestId: res.locals.requestId,
          },
          "Failed to record API usage",
        );
      });

    pendingWrites.add(write);

    void write.finally(() => {
      pendingWrites.delete(write);
    });
  });

  next();
};
