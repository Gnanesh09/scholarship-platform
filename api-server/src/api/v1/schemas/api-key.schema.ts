import { z } from "zod";

export const createApiKeySchema = z
  .object({
    name: z.string().trim().min(3).max(100),
  })
  .strict();

export const apiKeyIdSchema = z.string().uuid();
