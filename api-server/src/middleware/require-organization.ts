import type { RequestHandler } from "express";
import { z } from "zod";

import { prisma } from "../database/client";
import { traceOperation } from "../observability/trace-operation";

const organizationIdSchema = z.string().uuid();

export const requireOrganization: RequestHandler = async (req, res, next) => {
  try {
    const auth = res.locals.auth;

    if (!auth?.userId) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const parsed = organizationIdSchema.safeParse(req.params.organizationId);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ORGANIZATION_ID",
          message: "Invalid organization ID",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const membership = await traceOperation(
      "authorization.checkMembership",
      async () => {
        return prisma.organizationMember.findUnique({
          where: {
            userId_organizationId: {
              userId: auth.userId,
              organizationId: parsed.data,
            },
          },
          select: {
            role: true,
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
              },
            },
          },
        });
      },
    );

    if (!membership) {
      res.status(404).json({
        success: false,
        error: {
          code: "ORGANIZATION_NOT_FOUND",
          message: "Organization not found",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    if (membership.organization.status !== "ACTIVE") {
      res.status(403).json({
        success: false,
        error: {
          code: "ORGANIZATION_INACTIVE",
          message: "Organization is not active",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    res.locals.organization = {
      ...membership.organization,
      role: membership.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
