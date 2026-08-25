import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  output: "standalone",
  // standalone mode: .next/standalone contains only the files needed to run
  // the server — ideal for Docker where we copy a minimal image.

  async headers() {
    return [
      {
        source: "/(.*)",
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
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://sdk.cashfree.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-src 'self' https://sdk.cashfree.com https://*.cashfree.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://*.cashfree.com;",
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

export default withNextIntl(nextConfig);
