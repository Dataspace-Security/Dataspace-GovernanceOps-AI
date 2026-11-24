import * as Sentry from "@sentry/nextjs";
import { registerOTel } from "@vercel/otel";

/**
 * OPS-03 (docs/review/2026-11-22): point the trace exporter at the collector,
 * or switch it off.
 *
 * Previously `registerOTel` ran unconditionally. With no OTEL_EXPORTER_OTLP_*
 * variable set, @vercel/otel still attaches its default OTLP trace exporter,
 * which batches every replica's spans and POSTs them to
 * `http://localhost:4318/v1/traces`, where nothing listens — so traces went
 * nowhere, at a small constant per-replica cost. Now tracing is registered
 * only when a collector endpoint is actually configured (set
 * OTEL_EXPORTER_OTLP_ENDPOINT / _TRACES_ENDPOINT in the deploy environment to
 * the Temps collector to enable it).
 */
export async function register() {
  // Register the OTel SDK (and its OTLP exporter) only when a collector is
  // actually configured; otherwise traces would go nowhere.
  if (
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
  ) {
    registerOTel({ serviceName: "Dataspace-GovernanceOps-AI" });
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
