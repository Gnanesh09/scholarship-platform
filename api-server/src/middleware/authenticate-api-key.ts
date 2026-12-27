import type { RequestHandler } from "express";

import { verifyApiKey } from "../modules/api-key/api-key.service";

const API_KEY_PATTERN = /^sch_[A-Za-z0-9_-]{43}$/;

export const authenticateApiKey: RequestHandler = async (req, res, next) => {
  try {
    const rawApiKey = req.get("X-API-Key");

    if (!rawApiKey || !API_KEY_PATTERN.test(rawApiKey)) {
      res.status(401).json({
        success: false,
        error: {
          code: "INVALID_API_KEY",
          message: "Valid API key required",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const client = await verifyApiKey(rawApiKey);

    if (!client) {
      res.status(401).json({
        success: false,
        error: {
          code: "INVALID_API_KEY",
          message: "Valid API key required",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    res.locals.apiClient = {
      apiKeyId: client.apiKeyId,
      organizationId: client.organizationId,
    };

    next();
  } catch (error) {
    next(error);
  }
};
