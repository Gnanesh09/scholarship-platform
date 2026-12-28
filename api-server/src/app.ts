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
import { metricsMiddleware, trackRoute } from "./middleware/metrics.middleware";
import apiRoutes from "./api";

import { prisma } from "./database/client";
import { traceOperation } from "./observability/trace-operation";

const app = express();

app.disable("x-powered-by");

app.use(helmet());
if (env.NODE_ENV === "development") {
  app.use(
    cors({
      origin: ["http://localhost:3001", "http://localhost:3002"],

      allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],

      exposedHeaders: ["X-Request-ID", "X-Trace-ID"],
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
    serializers: {
      req: (req) => ({
        id: req.id,
        method: req.method,
        url: req.url?.split("?")[0],
      }),

      res: (res) => ({
        statusCode: res.statusCode,
      }),

      err: (err) => ({
        type: err.type,
      }),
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

app.get(
  "/ready",
  trackRoute("/ready"),

  async (req, res) => {
    try {
      await traceOperation("database.ping", async () => {
        await prisma.$queryRaw`SELECT 1`;
      });

      res.status(200).json({
        success: true,
        status: "ready",
        database: "connected",
        requestId: res.locals.requestId,
      });
    } catch {
      logger.warn(
        {
          requestId: res.locals.requestId,
          traceId: res.locals.traceId,
        },
        "Database readiness check failed",
      );

      res.status(503).json({
        success: false,
        status: "not_ready",
        database: "unavailable",
        requestId: res.locals.requestId,
      });
    }
  },
);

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
