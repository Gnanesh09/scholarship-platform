import { Router } from "express";
import { authenticate } from "../../../middleware/authenticate";
import { requireOrganization } from "../../../middleware/require-organization";
import { requireRole } from "../../../middleware/require-role";
import { previewVerificationController } from "../controllers/verification.controller";
import {
  getOrganizationController,
  getMembersController,
} from "../controllers/organization.controller";
import { trackRoute } from "../../../middleware/metrics.middleware";
import { registerOrganizationController } from "../controllers/organization.controller";
import {
  getApplicationReviewController,
  decideApplicationController,
  getReviewHistoryController,
  getCampaignBudgetController,
} from "../controllers/review.controller";
import {
  createApiKeyController,
  listApiKeysController,
  revokeApiKeyController,
} from "../controllers/api-key.controller";
import {
  addMemberController,
  updateMemberController,
  removeMemberController,
} from "../controllers/member.controller";
import { getUsageController } from "../controllers/usage.controller";
import {
  createCampaignController,
  listApplicationsController,
  listCampaignsController,
  updateCampaignStatusController,
} from "../controllers/scholarship.controller";

import { extractDocumentController } from "../controllers/document.controller";
import {
  createVerificationJobController,
  getVerificationJobController,
  listVerificationJobsController,
} from "../controllers/verification-job.controller";

const router = Router();

router.post(
  "/register",
  trackRoute("/api/v1/organizations/register"),
  registerOrganizationController,
);

router.get(
  "/:organizationId",

  trackRoute("/api/v1/organizations/:organizationId"),

  authenticate,
  requireOrganization,

  getOrganizationController,
);

router.get(
  "/:organizationId/members",

  trackRoute("/api/v1/organizations/:organizationId/members"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),

  getMembersController,
);

router.post(
  "/:organizationId/api-keys",

  trackRoute("/api/v1/organizations/:organizationId/api-keys"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "DEVELOPER"),

  createApiKeyController,
);

router.get(
  "/:organizationId/api-keys",

  trackRoute("/api/v1/organizations/:organizationId/api-keys"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "DEVELOPER"),

  listApiKeysController,
);

router.post(
  "/:organizationId/api-keys/:keyId/revoke",

  trackRoute("/api/v1/organizations/:organizationId/api-keys/:keyId/revoke"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "DEVELOPER"),

  revokeApiKeyController,
);

router.get(
  "/:organizationId/usage",

  trackRoute("/api/v1/organizations/:organizationId/usage"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "DEVELOPER"),

  getUsageController,
);

router.post(
  "/:organizationId/campaigns",

  trackRoute("/api/v1/organizations/:organizationId/campaigns"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),

  createCampaignController,
);

router.get(
  "/:organizationId/campaigns",

  trackRoute("/api/v1/organizations/:organizationId/campaigns"),

  authenticate,
  requireOrganization,

  listCampaignsController,
);

router.patch(
  "/:organizationId/campaigns/:campaignId/status",

  trackRoute(
    "/api/v1/organizations/:organizationId/campaigns/:campaignId/status",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),

  updateCampaignStatusController,
);

router.post(
  "/:organizationId/applications/:applicationId/verification-preview",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/verification-preview",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  previewVerificationController,
);

router.post(
  "/:organizationId/applications/:applicationId/documents/:documentId/extract",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/documents/:documentId/extract",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  extractDocumentController,
);

router.get(
  "/:organizationId/applications",

  trackRoute("/api/v1/organizations/:organizationId/applications"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  listApplicationsController,
);

router.post(
  "/:organizationId/applications/:applicationId/verification-jobs",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/verification-jobs",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  createVerificationJobController,
);

router.get(
  "/:organizationId/verification-jobs/:jobId",

  trackRoute("/api/v1/organizations/:organizationId/verification-jobs/:jobId"),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  getVerificationJobController,
);

router.get(
  "/:organizationId/applications/:applicationId/verification-jobs",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/verification-jobs",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  listVerificationJobsController,
);

router.get(
  "/:organizationId/applications/:applicationId/review",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/review",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  getApplicationReviewController,
);

router.post(
  "/:organizationId/applications/:applicationId/decision",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/decision",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),

  decideApplicationController,
);

router.get(
  "/:organizationId/applications/:applicationId/history",

  trackRoute(
    "/api/v1/organizations/:organizationId/applications/:applicationId/history",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN", "REVIEWER"),

  getReviewHistoryController,
);

router.get(
  "/:organizationId/campaigns/:campaignId/budget",

  trackRoute(
    "/api/v1/organizations/:organizationId/campaigns/:campaignId/budget",
  ),

  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),

  getCampaignBudgetController,
);

router.post(
  "/:organizationId/members",
  trackRoute("/api/v1/organizations/:organizationId/members"),
  authenticate,
  requireOrganization,
  requireRole("OWNER"),
  addMemberController,
);

router.patch(
  "/:organizationId/members/:memberId",
  trackRoute("/api/v1/organizations/:organizationId/members/:memberId"),
  authenticate,
  requireOrganization,
  requireRole("OWNER"),
  updateMemberController,
);

router.delete(
  "/:organizationId/members/:memberId",
  trackRoute("/api/v1/organizations/:organizationId/members/:memberId"),
  authenticate,
  requireOrganization,
  requireRole("OWNER"),
  removeMemberController,
);

export default router;
