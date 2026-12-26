import app from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      environment: env.NODE_ENV,
    },
    "Scholarship API started",
  );
});

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down server");

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 10000);

  server.close((error) => {
    clearTimeout(timeout);
    process.exit(error ? 1 : 0);
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
