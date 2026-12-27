import type { RequestHandler } from "express";

import { createApiKeySchema, apiKeyIdSchema } from "../schemas/api-key.schema";

import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
} from "../../../modules/api-key/api-key.service";

export const createApiKeyController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const parsed = createApiKeySchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid API key name",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const result = await createApiKey(
      res.locals.organization.id,
      res.locals.auth.userId,
      parsed.data.name,
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(201).json({
      success: true,
      data: result,
      message: "Save this API key. It will not be shown again.",
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const listApiKeysController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const keys = await listApiKeys(res.locals.organization.id);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: keys,
      count: keys.length,
      limit: 50,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const revokeApiKeyController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const parsed = apiKeyIdSchema.safeParse(req.params.keyId);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_API_KEY_ID",
          message: "Invalid API key ID",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const revoked = await revokeApiKey(
      res.locals.organization.id,
      parsed.data,
      res.locals.auth.userId,
    );

    if (!revoked) {
      res.status(404).json({
        success: false,
        error: {
          code: "API_KEY_NOT_FOUND",
          message: "API key not found",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
