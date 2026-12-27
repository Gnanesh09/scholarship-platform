import app from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { tracingProvider } from "./observability/tracing";

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
    },
    "Scholarship API started",
  );
});

let shuttingDown = false;

function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info({ signal }, "Shutting down server");

  const timeout = setTimeout(() => {
    logger.error("Shutdown timed out");
    process.exit(1);
  }, 10000);

  server.close(async (error) => {
    try {
      await tracingProvider.shutdown();

      process.exitCode = error ? 1 : 0;
    } catch {
      logger.error("Telemetry shutdown failed");
      process.exitCode = 1;
    } finally {
      clearTimeout(timeout);
    }
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
