import type { RequestHandler } from "express";
import type { OrganizationRole } from "../generated/prisma/client";

export function requireRole(
  ...allowedRoles: OrganizationRole[]
): RequestHandler {
  return (_req, res, next) => {
    const organization = res.locals.organization;

    if (!organization || !allowedRoles.includes(organization.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: "INSUFFICIENT_PERMISSIONS",
          message: "You do not have permission to perform this action",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    next();
  };
}
