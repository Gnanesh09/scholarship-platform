import { Router } from "express";
import healthRoutes from "./routes/health.routes";
import organizationRoutes from "./routes/organization.routes";
import authRoutes from "./routes/auth.routes";
import integrationRoutes from "./routes/integration.routes";

const router = Router();

router.use("/health", healthRoutes);
router.use("/organizations", organizationRoutes);
router.use("/auth", authRoutes);
router.use("/integrations", integrationRoutes);
export default router;
