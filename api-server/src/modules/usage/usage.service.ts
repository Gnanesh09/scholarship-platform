import { prisma } from "../../database/client";
import { traceOperation } from "../../observability/trace-operation";

export async function getUsageSummary(organizationId: string, days: number) {
  return traceOperation("usage.getSummary", async () => {
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const rows = await prisma.apiUsageEvent.groupBy({
      by: ["apiKeyId", "method", "route", "statusCode"],

      where: {
        organizationId,
        createdAt: {
          gte: from,
        },
      },

      _count: {
        _all: true,
      },

      _sum: {
        durationMs: true,
      },
    });

    let totalRequests = 0;
    let successfulRequests = 0;
    let failedRequests = 0;
    let rateLimitedRequests = 0;
    let totalDuration = 0;

    for (const row of rows) {
      const count = row._count._all;

      totalRequests += count;
      totalDuration += row._sum.durationMs ?? 0;

      if (row.statusCode >= 200 && row.statusCode < 300) {
        successfulRequests += count;
      }

      if (row.statusCode >= 400) {
        failedRequests += count;
      }

      if (row.statusCode === 429) {
        rateLimitedRequests += count;
      }
    }

    return {
      periodDays: days,

      totalRequests,
      successfulRequests,
      failedRequests,
      rateLimitedRequests,

      averageLatencyMs: totalRequests
        ? Math.round(totalDuration / totalRequests)
        : 0,

      breakdown: rows.map((row) => ({
        apiKeyId: row.apiKeyId,
        method: row.method,
        route: row.route,
        statusCode: row.statusCode,
        requests: row._count._all,

        averageLatencyMs: Math.round(
          (row._sum.durationMs ?? 0) / row._count._all,
        ),
      })),
    };
  });
}
