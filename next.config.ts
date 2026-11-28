import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  output: "standalone",
  // Standalone mode trims the server output to the files needed for runtime.

  async headers() {
    return [
      {
        // Everything EXCEPT the public embed widgets (handled below). The
        // negative lookahead keeps `frame-ancestors 'none'` / X-Frame-Options
        // DENY off the /embed/* routes, which must be iframe-able on customer
        // sites.
        source: "/((?!embed).*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://sdk.cashfree.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-src 'self' https://sdk.cashfree.com https://*.cashfree.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://*.cashfree.com;",
          },
        ],
      },
      {
        // Public embed widgets — must be embeddable on any customer website, so
        // no X-Frame-Options and `frame-ancestors *`. Keeps the other hardening.
        source: "/embed/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors *; base-uri 'self';",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Premium-nav friendly URLs (Sprint 15). Canonical pages still live at
      // /compliance and /reports; these aliases 308-redirect so the renamed
      // labels (Assessments / Insights) also work as typed URLs. API namespaces
      // (/api/compliance/*) are untouched.
      {
        source: "/:locale(en|hi)/assessments",
        destination: "/:locale/compliance",
        permanent: true,
      },
      {
        source: "/:locale(en|hi)/assessments/:path*",
        destination: "/:locale/compliance/:path*",
        permanent: true,
      },
      {
        source: "/:locale(en|hi)/insights",
        destination: "/:locale/reports",
        permanent: true,
      },
      {
        source: "/:locale(en|hi)/insights/:path*",
        destination: "/:locale/reports/:path*",
        permanent: true,
      },
    ];
  },
};

const configWithIntl = withNextIntl(nextConfig);

export default withSentryConfig(configWithIntl, {
  // For all available options, see:
  // https://github.com/getsentry/sentry-webpack-plugin#options

  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  widenClientFileUpload: true,
  tunnelRoute: "/monitoring",
});
