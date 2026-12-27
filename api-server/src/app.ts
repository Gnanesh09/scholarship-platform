import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { env } from "./config/env";
import { logger } from "./config/logger";
import { requestId } from "./middleware/request-id";
import { errorHandler } from "./middleware/error-handler";
import { registry } from "./observability/metrics";
import { tracingMiddleware } from "./middleware/tracing.middleware";
import { metricsMiddleware } from "./middleware/metrics.middleware";
import apiRoutes from "./api";
const app = express();

app.disable("x-powered-by");

app.use(helmet());

if (env.NODE_ENV === "development") {
  app.use(
    cors({
      origin: "http://localhost:3001",
    }),
  );
}

app.use(requestId);
app.use(metricsMiddleware);
app.use(tracingMiddleware);

app.use(
  pinoHttp({
    logger,

    genReqId: (_req, res) => {
      return String(res.getHeader("X-Request-ID"));
    },

    autoLogging: {
      ignore: (req) => req.url?.split("?")[0] === "/metrics",
    },

    customProps: (_req, res) => ({
      traceId: res.getHeader("X-Trace-ID"),
    }),
  }),
);

app.use(express.json({ limit: "1mb" }));

// API routes
app.use("/api", apiRoutes);

if (env.NODE_ENV === "development") {
  app.get("/metrics", async (req, res, next) => {
    try {
      res.setHeader("Content-Type", registry.contentType);

      res.send(await registry.metrics());
    } catch (error) {
      next(error);
    }
  });
}
// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "The requested endpoint does not exist",
    },
    requestId: res.locals.requestId,
  });
});

// Global error handler
app.use(errorHandler);

export default app;
