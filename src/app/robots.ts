import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Authenticated app surfaces — must be blocked for EVERY locale.
const AUTH_PATHS = [
  "/admin",
  "/dashboard",
  "/compliance",
  "/governance",
  "/reports",
  "/approvals",
  "/billing",
  "/consultant",
  "/account",
];

export default function robots(): MetadataRoute.Robots {
  const disallow = [
    "/api/",
    ...AUTH_PATHS.flatMap((p) =>
      routing.locales.map((locale) => `/${locale}${p}`),
    ),
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
