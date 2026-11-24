import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * OPS-03 (docs/review/2026-11-22): production had no error tracking, tracing
 * or alerting. In code: the browser Sentry config lived in
 * `sentry.client.config.ts`, which Next 16's Turbopack build does NOT bundle
 * (browser reporting stayed off even with a DSN set); server/edge read only
 * `NEXT_PUBLIC_SENTRY_DSN`; `tracesSampleRate` and `replaysOnErrorSampleRate`
 * were 1.0 — every request trace and every error replay of a compliance
 * product shipping to a third party; `registerOTel` POSTed to
 * `localhost:4318` on every replica when no collector is configured; and the
 * `/monitoring` Sentry tunnel was 307-redirected by the i18n proxy.
 *
 * These tests pin the in-repo fixes so they cannot regress.
 */
const ROOT = path.resolve(__dirname, "..");

function read(rel: string): string | null {
  try {
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
  } catch {
    return null;
  }
}

describe("OPS-03: browser Sentry lives in instrumentation-client (Next 16)", () => {
  it("initializes browser Sentry from src/instrumentation-client.ts", () => {
    const client = read("src/instrumentation-client.ts");
    expect(client, "src/instrumentation-client.ts must exist").toBeTruthy();
    expect(client as string).toContain("Sentry.init");
    expect(client as string).toContain("NEXT_PUBLIC_SENTRY_DSN");
  });

  it("does NOT ship the un-bundled sentry.client.config.ts", () => {
    // Under Turbopack this file is inert (0 Sentry code in the client bundle);
    // leaving it is a trap that makes the config look wired when it is not.
    expect(
      read("sentry.client.config.ts") === null,
      "sentry.client.config.ts must be removed (moved to src/instrumentation-client.ts)",
    ).toBe(true);
  });
});

describe("OPS-03: sampling and replay masking (PII must not ship)", () => {
  const client = read("src/instrumentation-client.ts") as string;

  it("does not sample 100% of browser traces", () => {
    // /tracesSampleRate: 1\.0/ must not appear as the browser rate.
    expect(client).not.toMatch(/tracesSampleRate:\s*1\.0\b/);
  });

  it("caps on-error replay sampling and masks all replay text + inputs", () => {
    expect(client).not.toMatch(/replaysOnErrorSampleRate:\s*1\.0\b/);
    // A compliance product: a replay must never capture DOM text or form
    // inputs in the clear. In @sentry 11.x the privacy options live on the
    // replayIntegration (from @sentry/react) as maskAllText / maskAllInputs.
    expect(client).toContain("maskAllText: true");
    expect(client).toContain("maskAllInputs: true");
    expect(client).toContain("replayIntegration");
  });
});

describe("OPS-03: server/edge DSN + OTel gating", () => {
  it("server config prefers a server-side SENTRY_DSN over the public DSN", () => {
    const server = read("sentry.server.config.ts") as string;
    expect(server).toContain("SENTRY_DSN");
    // A plain (non-NEXT_PUBLIC) DSN must be usable so the secret is not
    // forced into the client bundle.
    expect(server).toMatch(
      /process\.env\.SENTRY_DSN\s*\?\?\s*process\.env\.NEXT_PUBLIC_SENTRY_DSN/,
    );
  });

  it("edge config prefers a server-side SENTRY_DSN", () => {
    const edge = read("sentry.edge.config.ts") as string;
    expect(edge).toMatch(
      /process\.env\.SENTRY_DSN\s*\?\?\s*process\.env\.NEXT_PUBLIC_SENTRY_DSN/,
    );
  });

  it("does not start OTel trace export when no collector endpoint is configured", () => {
    // Otherwise every replica batches spans and POSTs them to its own
    // localhost:4318 (the @vercel/otel default), where nothing listens.
    const inst = read("src/instrumentation.ts") as string;
    expect(inst).toContain("OTEL_EXPORTER_OTLP_ENDPOINT");
    // The register's "switch it off" option: register only when an endpoint
    // (or an explicit service name) is configured.
    expect(inst).toMatch(
      /if\s*\(\s*process\.env\.(OTEL_EXPORTER_OTLP_ENDPOINT|OTEL_EXPORTER_OTLP_TRACES_ENDPOINT)/,
    );
  });
});

describe("OPS-03: the /monitoring tunnel is not intercepted by the proxy", () => {
  it("the proxy passes /monitoring straight through to the Sentry tunnel route", () => {
    const proxy = read("src/proxy.ts") as string;
    // The i18n middleware used to 307 /monitoring → /en/monitoring (a 404),
    // silently dropping Sentry browser events. The proxy must short-circuit
    // it before i18n.
    expect(proxy).toMatch(/monitoring/);
    expect(proxy).toMatch(/NextResponse\.next\(\)/);
    // The exemption must be explicit (not accidental): the path is named.
    expect(proxy).toMatch(/\/monitoring/);
  });
});
