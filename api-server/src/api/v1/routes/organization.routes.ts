import { Router } from "express";
import { authenticate } from "../../../middleware/authenticate";
import { requireOrganization } from "../../../middleware/require-organization";
import { requireRole } from "../../../middleware/require-role";

import {
  getOrganizationController,
  getMembersController,
} from "../controllers/organization.controller";
import { trackRoute } from "../../../middleware/metrics.middleware";
import { registerOrganizationController } from "../controllers/organization.controller";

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

export default router;
