import pino from "pino";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { env } from "./env";

const logDirectory = resolve(import.meta.dir, "../../logs");

mkdirSync(logDirectory, { recursive: true });

const logFile = resolve(logDirectory, "server.log");

export const logger = pino(
  {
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
  },

  pino.multistream([
    {
      stream: process.stdout,
    },
    {
      stream: pino.destination({
        dest: logFile,
        sync: false,
      }),
    },
  ]),
);
