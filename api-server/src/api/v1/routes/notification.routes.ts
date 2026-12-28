import { Router } from "express";
import { z } from "zod";

import { authenticate } from "../../../middleware/authenticate";

import { trackRoute } from "../../../middleware/metrics.middleware";

import {
  listNotifications,
  unreadCount,
  markAsRead,
  markAllAsRead,
} from "../../../modules/notification/notification.service";

const router = Router();

router.get(
  "/",
  trackRoute("/api/v1/notifications"),
  authenticate,

  async (_req, res, next) => {
    try {
      const notifications = await listNotifications(res.locals.auth.userId);

      res.setHeader("Cache-Control", "no-store");

      res.json({
        success: true,
        data: notifications,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/unread-count",
  trackRoute("/api/v1/notifications/unread-count"),
  authenticate,

  async (_req, res, next) => {
    try {
      const count = await unreadCount(res.locals.auth.userId);

      res.setHeader("Cache-Control", "no-store");

      res.json({
        success: true,
        data: { count },
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/read-all",
  trackRoute("/api/v1/notifications/read-all"),
  authenticate,

  async (_req, res, next) => {
    try {
      const result = await markAllAsRead(res.locals.auth.userId);

      res.json({
        success: true,
        data: { updated: result.count },
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/:notificationId/read",
  trackRoute("/api/v1/notifications/:notificationId/read"),
  authenticate,

  async (req, res, next) => {
    try {
      const id = z.string().uuid().safeParse(req.params.notificationId);

      if (!id.success) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_NOTIFICATION_ID" },
        });

        return;
      }

      const result = await markAsRead(res.locals.auth.userId, id.data);

      res.json({
        success: true,
        data: { updated: result.count },
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
