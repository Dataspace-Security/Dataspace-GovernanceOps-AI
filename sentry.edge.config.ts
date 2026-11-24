import * as Sentry from "@sentry/nextjs";

/**
 * OPS-03 (docs/review/2026-11-22): edge-runtime Sentry. Mirrors the server
 * config — prefer a server-side SENTRY_DSN and sample traces at 10% instead of
 * 100%.
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  debug: false,
});
