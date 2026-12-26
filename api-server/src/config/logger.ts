import pino from "pino";
import { env } from "./env";

export const logger = pino({
  level: env.LOG_LEVEL,

  base: {
    service: "scholarship-api",
    environment: env.NODE_ENV,
  },

  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    "req.headers.x-api-key",
    "res.headers.set-cookie",
  ],
});
