import type { Request, Response, NextFunction } from "express";

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = crypto.randomUUID();

  res.locals.requestId = id;
  res.setHeader("X-Request-ID", id);

  next();
}
