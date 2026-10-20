import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { LIVE_FRAMEWORKS } from "@/lib/framework-content";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Public marketing / informational pages only — authenticated app routes are
// excluded (see robots.ts).
const PUBLIC_PATHS = [
  "",
  "/features",
  "/docs",
  "/frameworks",
  ...LIVE_FRAMEWORKS.map((f) => `/frameworks/${f.slug}`),
  "/pricing",
  "/security",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
  "/legal",
  "/login",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PUBLIC_PATHS.map((path) => ({
    url: `${BASE}/${routing.defaultLocale}${path}`,
    lastModified,
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((l) => [l, `${BASE}/${l}${path}`]),
      ),
    },
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : path.startsWith("/frameworks") ? 0.9 : 0.7,
  }));
}
