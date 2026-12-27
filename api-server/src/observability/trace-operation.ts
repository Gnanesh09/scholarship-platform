import { SpanStatusCode } from "@opentelemetry/api";
import { tracer } from "./tracing";

export async function traceOperation<T>(
  name: string,
  operation: () => T | Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, async (span) => {
    try {
      return await operation();
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
      });

      throw error;
    } finally {
      span.end();
    }
  });
}
