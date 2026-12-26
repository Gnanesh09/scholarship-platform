import {
  Registry,
  Counter,
  Histogram,
  Gauge,
  collectDefaultMetrics,
} from "prom-client";

export const registry = new Registry();

registry.setDefaultLabels({
  service: "scholarship-api",
});

collectDefaultMetrics({
  register: registry,
});

export const httpRequestsTotal = new Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"] as const,
  registers: [registry],
});

export const httpRequestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

export const activeRequests = new Gauge({
  name: "http_active_requests",
  help: "Number of currently active HTTP requests",
  registers: [registry],
});

export const abortedRequests = new Counter({
  name: "http_aborted_requests_total",
  help: "Requests closed before completion",
  registers: [registry],
});
