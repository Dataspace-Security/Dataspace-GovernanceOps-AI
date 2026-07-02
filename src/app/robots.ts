import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Keep authenticated app surfaces out of the index.
        disallow: [
          "/api/",
          "/en/admin",
          "/en/dashboard",
          "/en/compliance",
          "/en/governance",
          "/en/reports",
          "/en/approvals",
          "/en/billing",
          "/en/consultant",
          "/en/account",
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
