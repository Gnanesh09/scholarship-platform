import type { RequestHandler } from "express";

import { uuidSchema } from "../schemas/scholarship.schema";

import {
  previewVerification,
} from "../../../modules/verification/verification.service";

export const previewVerificationController: RequestHandler =
  async (req, res, next) => {
    try {
      const parsed = uuidSchema.safeParse(
        req.params.applicationId,
      );

      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_APPLICATION_ID",
            message: "Invalid application ID",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      const result = await previewVerification(
        res.locals.organization.id,
        parsed.data,
      );

      if (result.kind !== "SUCCESS") {
        const notFound = result.kind === "NOT_FOUND";

        res.status(notFound ? 404 : 502).json({
          success: false,

          error: {
            code: notFound
              ? "APPLICATION_NOT_FOUND"
              : "AI_ENGINE_UNAVAILABLE",

            message: notFound
              ? "Application not found"
              : "AI processing service unavailable",
          },

          requestId: res.locals.requestId,
        });

        return;
      }

      res.setHeader("Cache-Control", "no-store");

      res.status(200).json({
        success: true,
        data: result.data,
        requestId: res.locals.requestId,
      });

    } catch (error) {
      next(error);
    }
  };