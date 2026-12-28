import { Router } from "express";
import { z } from "zod";

import { Prisma } from "../../../generated/prisma/client";

import { authenticate } from "../../../middleware/authenticate";

import { requireOrganization } from "../../../middleware/require-organization";

import { requireRole } from "../../../middleware/require-role";

import { trackRoute } from "../../../middleware/metrics.middleware";

import {
  createDisbursement,
  listDisbursements,
  updateDisbursement,
  getDisbursementSummary,
} from "../../../modules/disbursement/disbursement.service";

const router = Router({ mergeParams: true });

const idSchema = z.string().uuid();

const remarks = z.string().trim().min(5).max(500);

const updateSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("PAID"),
      transactionReference: z.string().trim().min(5).max(150),
      remarks,
    })
    .strict(),

  z
    .object({
      status: z.literal("FAILED"),
      remarks,
    })
    .strict(),

  z
    .object({
      status: z.literal("PENDING"),
      remarks,
    })
    .strict(),
]);

const guards = [
  authenticate,
  requireOrganization,
  requireRole("OWNER", "ADMIN"),
];

router.post(
  "/",

  trackRoute("/api/v1/organizations/:organizationId/disbursements"),

  ...guards,

  async (req, res, next) => {
    try {
      const id = idSchema.safeParse(req.body?.applicationId);

      if (!id.success) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_APPLICATION_ID" },
        });

        return;
      }

      const result = await createDisbursement(
        res.locals.organization.id,
        id.data,
        res.locals.auth.userId,
      );

      if (!result) {
        res.status(409).json({
          success: false,
          error: { code: "APPLICATION_NOT_APPROVED" },
        });

        return;
      }

      res.status(201).json({
        success: true,
        data: result,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        res.status(409).json({
          success: false,
          error: { code: "DISBURSEMENT_ALREADY_EXISTS" },
        });

        return;
      }

      next(error);
    }
  },
);

router.get(
  "/",

  trackRoute("/api/v1/organizations/:organizationId/disbursements"),

  ...guards,

  async (_req, res, next) => {
    try {
      const records = await listDisbursements(res.locals.organization.id);

      res.setHeader("Cache-Control", "no-store");

      res.json({
        success: true,
        data: records,
        count: records.length,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/summary",

  trackRoute("/api/v1/organizations/:organizationId/disbursements/summary"),

  ...guards,

  async (_req, res, next) => {
    try {
      const result = await getDisbursementSummary(res.locals.organization.id);

      res.setHeader("Cache-Control", "no-store");

      res.json({
        success: true,
        data: result,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/:disbursementId/status",

  trackRoute(
    "/api/v1/organizations/:organizationId/disbursements/:disbursementId/status",
  ),

  ...guards,

  async (req, res, next) => {
    try {
      const id = idSchema.safeParse(req.params.disbursementId);

      const input = updateSchema.safeParse(req.body);

      if (!id.success || !input.success) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_DISBURSEMENT_REQUEST" },
        });

        return;
      }

      const result = await updateDisbursement(
        res.locals.organization.id,
        id.data,
        res.locals.auth.userId,
        input.data,
      );

      if (!result) {
        res.status(409).json({
          success: false,
          error: { code: "INVALID_DISBURSEMENT_TRANSITION" },
        });

        return;
      }

      res.json({
        success: true,
        data: result,
        requestId: res.locals.requestId,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        res.status(409).json({
          success: false,
          error: { code: "DUPLICATE_TRANSACTION_REFERENCE" },
        });

        return;
      }

      next(error);
    }
  },
);

export default router;
