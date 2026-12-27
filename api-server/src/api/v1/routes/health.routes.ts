import { Router } from "express";
import { trackRoute } from "../../../middleware/metrics.middleware";
import { getHealthStatus } from "../../../modules/health/health.service";

const router = Router();

router.get(
  "/",
  trackRoute("/api/v1/health"),

  async (req, res, next) => {
    try {
      const health = await getHealthStatus();

      res.status(200).json({
        success: true,
        ...health,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
