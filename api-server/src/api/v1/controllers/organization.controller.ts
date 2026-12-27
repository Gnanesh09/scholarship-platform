import type { Request, Response, NextFunction, RequestHandler } from "express";

import { Prisma } from "../../../generated/prisma/client";
import { registerOrganizationSchema } from "../schemas/organization.schema";
import { registerOrganization } from "../../../modules/organization/organization.service";
import { getOrganizationMembers } from "../../../modules/organization/organization.service";

export async function registerOrganizationController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const parsed = registerOrganizationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid registration data",

        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      requestId: res.locals.requestId,
    });
  }

  try {
    const result = await registerOrganization(parsed.data);

    return res.status(201).json({
      success: true,
      data: result,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        success: false,
        error: {
          code: "REGISTRATION_CONFLICT",
          message: "An account or organization already exists",
        },
        requestId: res.locals.requestId,
      });
    }

    next(error);
  }
}

export const getOrganizationController: RequestHandler = (_req, res) => {
  res.status(200).json({
    success: true,
    data: res.locals.organization,
    requestId: res.locals.requestId,
  });
};

export const getMembersController: RequestHandler = async (_req, res, next) => {
  try {
    const organizationId = res.locals.organization.id;

    const members = await getOrganizationMembers(organizationId);

    res.status(200).json({
      success: true,
      data: members,
      count: members.length,
      limit: 50,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};
