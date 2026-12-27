import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
  AI_ENGINE_URL: z.string().url(),
AI_ENGINE_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal"])
    .default("info"),
});

export const env = envSchema.parse(process.env);
