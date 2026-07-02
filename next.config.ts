import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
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
