import type { Request, Response, NextFunction } from "express";

import { verifyAccessToken } from "../modules/auth/token.service";
import { prisma } from "../database/client";
import { traceOperation } from "../observability/trace-operation";

function unauthorized(res: Response) {
  res.setHeader("WWW-Authenticate", "Bearer");

  return res.status(401).json({
    success: false,

    error: {
      code: "UNAUTHORIZED",
      message: "Valid authentication required",
    },

    requestId: res.locals.requestId,
  });
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const authorization = req.headers.authorization;

  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return unauthorized(res);
  }

  let userId: string;

  try {
    userId = await traceOperation("auth.verifyAccessToken", () =>
      verifyAccessToken(match[1]!),
    );
  } catch {
    return unauthorized(res);
  }

  try {
    const user = await traceOperation("database.validateSessionUser", () =>
      prisma.user.findFirst({
        where: {
          id: userId,
          isActive: true,
        },

        select: {
          id: true,
          platformRole: true,
        },
      }),
    );

    if (!user) {
      return unauthorized(res);
    }

    res.locals.auth = {
      userId: user.id,
      platformRole: user.platformRole,
    };

    next();
  } catch (error) {
    next(error);
  }
}
