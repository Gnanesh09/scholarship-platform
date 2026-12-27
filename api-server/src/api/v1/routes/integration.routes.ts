import { Router } from "express";

import { trackRoute } from "../../../middleware/metrics.middleware";

import { authenticateApiKey } from "../../../middleware/authenticate-api-key";
import { usageMiddleware } from "../../../middleware/usage.middleware";
import {
  apiKeyIpRateLimiter,
  apiKeyRateLimiter,
} from "../../../middleware/rate-limit";

import { verifyIntegrationController } from "../controllers/integration.controller";
import {
  submitApplicationController,
  getApplicationController,
} from "../controllers/scholarship.controller";

const router = Router();

router.get(
  "/verify",

  trackRoute("/api/v1/integrations/verify"),
  usageMiddleware,
  apiKeyIpRateLimiter,
  authenticateApiKey,

  apiKeyRateLimiter,

  verifyIntegrationController,
);

router.post(
  "/campaigns/:campaignId/applications",

  trackRoute("/api/v1/integrations/campaigns/:campaignId/applications"),

  usageMiddleware,
  apiKeyIpRateLimiter,
  authenticateApiKey,
  apiKeyRateLimiter,

  submitApplicationController,
);

router.get(
  "/applications/:applicationId",

  trackRoute("/api/v1/integrations/applications/:applicationId"),

  usageMiddleware,
  apiKeyIpRateLimiter,
  authenticateApiKey,
  apiKeyRateLimiter,

  getApplicationController,
);

export default router;
