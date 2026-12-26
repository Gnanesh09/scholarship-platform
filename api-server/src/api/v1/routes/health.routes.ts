import { Router } from "express";
import { trackRoute } from "../../../middleware/metrics.middleware";

const router = Router();

router.get("/", trackRoute("/api/v1/health"), (req, res) => {
  return res.status(200).json({
    success: true,
    service: "scholarship-api",
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    requestId: res.locals.requestId,
  });
});

export default router;
