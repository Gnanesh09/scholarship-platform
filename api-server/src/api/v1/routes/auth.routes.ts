import { Router } from "express";

import { loginController, meController } from "../controllers/auth.controller";

import { authenticate } from "../../../middleware/authenticate";
import { authRateLimiter } from "../../../middleware/rate-limit";
import { trackRoute } from "../../../middleware/metrics.middleware";

const router = Router();

router.post(
  "/login",
  trackRoute("/api/v1/auth/login"),
  authRateLimiter,
  loginController,
);

router.get("/me", trackRoute("/api/v1/auth/me"), authenticate, meController);

export default router;
