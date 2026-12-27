import type { Request, Response, NextFunction } from "express";

import { loginSchema } from "../schemas/auth.schema";
import { login } from "../../../modules/auth/auth.service";
import { prisma } from "../../../database/client";
import { traceOperation } from "../../../observability/trace-operation";

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader("Cache-Control", "no-store");

  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid login data",
      },
      requestId: res.locals.requestId,
    });
  }

  try {
    const result = await login(parsed.data.email, parsed.data.password);

    if (!result) {
      return res.status(401).json({
        success: false,
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password",
        },
        requestId: res.locals.requestId,
      });
    }

    res.status(200).json({
      success: true,
      data: result,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
}

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader("Cache-Control", "no-store");

  try {
    const user = await traceOperation("database.getCurrentUser", () =>
      prisma.user.findFirst({
        where: {
          id: res.locals.auth.userId,
          isActive: true,
        },

        select: {
          id: true,
          name: true,
          email: true,
          platformRole: true,

          memberships: {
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
          },
        },
      }),
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Valid authentication required",
        },
        requestId: res.locals.requestId,
      });
    }

    res.status(200).json({
      success: true,
      data: user,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
}
