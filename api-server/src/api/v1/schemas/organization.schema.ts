import { z } from "zod";

export const registerOrganizationSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(100),

    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

    name: z.string().trim().min(2).max(100),

    email: z.string().trim().toLowerCase().email().max(254),

    password: z.string().min(15).max(128),
  })
  .strict();
