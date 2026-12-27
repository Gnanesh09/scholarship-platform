import type { Request, Response, NextFunction } from "express";

import {
  context,
  propagation,
  ROOT_CONTEXT,
  trace,
  SpanKind,
  SpanStatusCode,
} from "@opentelemetry/api";

import { tracer } from "../observability/tracing";

export function tracingMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.path === "/metrics") {
    return next();
  }

  const parentContext = propagation.extract(ROOT_CONTEXT, req.headers);

  const span = tracer.startSpan(
    req.method,
    {
      kind: SpanKind.SERVER,
      attributes: {
        "http.request.method": req.method,
        "request.id": res.locals.requestId,
      },
    },
    parentContext,
  );

  res.locals.traceId = span.spanContext().traceId;

  res.setHeader("X-Trace-ID", res.locals.traceId);

  let ended = false;

  res.once("finish", () => {
    if (ended) return;
    ended = true;

    const route = res.locals.metricRoute ?? "unmatched";

    span.updateName(`${req.method} ${route}`);
    span.setAttribute("http.route", route);
    span.setAttribute("http.response.status_code", res.statusCode);

    if (res.statusCode >= 500) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
      });
    }

    span.end();
  });

  res.once("close", () => {
    if (ended) return;
    ended = true;

    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: "Request aborted",
    });

    span.end();
  });

  context.with(trace.setSpan(parentContext, span), () => next());
}
