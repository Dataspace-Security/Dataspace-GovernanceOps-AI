import * as Sentry from "@sentry/nextjs";

/**
 * OPS-03 (docs/review/2026-11-22): server-side Sentry. The register kept
 * browser/server on the NEXT_PUBLIC_ DSN only — prefer a plain server-side
 * SENTRY_DSN so the secret is not forced into the client bundle, and sample
 * traces at 10% instead of 100% (every request trace of a compliance product
 * must not ship by default).
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  debug: false,
});
