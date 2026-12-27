import { traceOperation } from "../../observability/trace-operation";

export async function getHealthStatus() {
  return traceOperation("health.getStatus", () => {
    return {
      service: "scholarship-api",
      status: "healthy",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  });
}
