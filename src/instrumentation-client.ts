import * as Sentry from "@sentry/nextjs";
import { replayIntegration } from "@sentry/react";

/**
 * OPS-03 (docs/review/2026-11-22): browser-side Sentry init.
 *
 * Next 16 (Turbopack) does NOT bundle the legacy `sentry.client.config.ts`
 * file — the browser config has to live here (`src/instrumentation-client.ts`),
 * which is why the old setup left browser error reporting off even when a DSN
 * was set. (`@sentry/nextjs` re-exports `init`; `replayIntegration` comes
 * from `@sentry/react`, since this `@sentry` build does not re-export it.)
 *
 * Sampling is deliberately modest and PII-conscious: this is a compliance
 * product holding personal data, so we sample ~10% of traces, cap session
 * replays at 5% and on-error replays at 20%, and mask ALL replay text and
 * inputs so no names, emails or evidence content ship to Sentry in the clear.
 *
 * `NEXT_PUBLIC_SENTRY_DSN` is inlined at build time, so the value must be
 * supplied as a build argument / env var to the image build.
 */
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // ~10% of traces; the register recommended 0.05–0.1.
  tracesSampleRate: 0.1,
  // A small, bounded slice of sessions — never the whole user population.
  replaysSessionSampleRate: 0.05,
  replaysOnErrorSampleRate: 0.2,
  integrations: [
    replayIntegration({
      // Mask every text node and input in a replay (PII guard).
      maskAllText: true,
      maskAllInputs: true,
    }),
  ],
});
