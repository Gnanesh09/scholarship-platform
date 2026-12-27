import type { RequestHandler } from "express";
import { z } from "zod";

import { getUsageSummary } from "../../../modules/usage/usage.service";

const periodSchema = z.enum(["1", "7", "30"]).default("7");

export const getUsageController: RequestHandler = async (req, res, next) => {
  try {
    const parsed = periodSchema.safeParse(req.query.days);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_PERIOD",
          message: "Days must be 1, 7 or 30",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const result = await getUsageSummary(
      res.locals.organization.id,
      Number(parsed.data),
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: result,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};
