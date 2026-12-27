import { trace } from "@opentelemetry/api";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

const exporter = new OTLPTraceExporter({
  url: "http://localhost:4318/v1/traces",
});

export const tracingProvider = new NodeTracerProvider({
  resource: resourceFromAttributes({
    "service.name": "scholarship-api",
    "service.version": "1.0.0",
  }),

  spanProcessors: [new BatchSpanProcessor(exporter)],
});

tracingProvider.register();

export const tracer = trace.getTracer("scholarship-api", "1.0.0");
