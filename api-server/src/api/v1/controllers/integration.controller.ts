import type { RequestHandler } from "express";

export const verifyIntegrationController: RequestHandler = (_req, res) => {
  const client = res.locals.apiClient;

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "API key authenticated successfully",

    data: {
      apiKeyId: client.apiKeyId,
      organizationId: client.organizationId,
      authenticated: true,
    },

    requestId: res.locals.requestId,
  });
};
