import { Router } from "express";

import { trackRoute } from "../../../middleware/metrics.middleware";
import { registerOrganizationController } from "../controllers/organization.controller";

const router = Router();

router.post(
  "/register",
  trackRoute("/api/v1/organizations/register"),
  registerOrganizationController,
);

export default router;
