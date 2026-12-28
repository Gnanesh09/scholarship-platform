import { Router } from "express";
import healthRoutes from "./routes/health.routes";
import organizationRoutes from "./routes/organization.routes";
import authRoutes from "./routes/auth.routes";
import integrationRoutes from "./routes/integration.routes";
import notificationRoutes from "./routes/notification.routes";
import disbursementRoutes from "./routes/disbursement.routes";

const router = Router();

router.use("/health", healthRoutes);
router.use("/organizations", organizationRoutes);
router.use("/auth", authRoutes);
router.use("/integrations", integrationRoutes);
router.use("/notifications", notificationRoutes);
router.use("/:organizationId/disbursements", disbursementRoutes);
export default router;
