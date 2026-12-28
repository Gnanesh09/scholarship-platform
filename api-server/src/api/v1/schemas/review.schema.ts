import { z } from "zod";

const remarks = z.string().trim().min(10).max(3000);

export const reviewSchema = z.discriminatedUnion("decision", [
  z
    .object({
      decision: z.literal("APPROVED"),
      remarks,

      awardedPaise: z.string().regex(/^[1-9]\d{0,17}$/),
    })
    .strict(),

  z
    .object({
      decision: z.literal("REJECTED"),
      remarks,
    })
    .strict(),

  z
    .object({
      decision: z.literal("NEEDS_INFORMATION"),
      remarks,
    })
    .strict(),
]);

export type ReviewInput = z.infer<typeof reviewSchema>;
