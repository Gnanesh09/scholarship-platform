import type { Request, Response, NextFunction } from "express";

import {
  httpRequestsTotal,
  httpRequestDuration,
  activeRequests,
  abortedRequests,
} from "../observability/metrics";

export function metricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.path === "/metrics") {
    return next();
  }

  const start = performance.now();

  activeRequests.inc();

  let recorded = false;

  res.once("finish", () => {
    if (recorded) return;
    recorded = true;

    const duration = (performance.now() - start) / 1000;

    const labels = {
      method: req.method,
      route: res.locals.metricRoute ?? "unmatched",
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, duration);

    activeRequests.dec();
  });

  res.once("close", () => {
    if (recorded) return;
    recorded = true;

    abortedRequests.inc();
    activeRequests.dec();
  });

  next();
}

export function trackRoute(route: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.locals.metricRoute = route;
    next();
  };
}
