import type { Request, Response, NextFunction } from "express";

import { logger } from "../config/logger";

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    return next(error);
  }

  logger.error(
    {
      errorName: error.name,
      requestId: res.locals.requestId,
    },
    "Request failed",
  );

  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    },
    requestId: res.locals.requestId,
  });
}
