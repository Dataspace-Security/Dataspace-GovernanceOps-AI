import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

// Member-only workspace prefixes an external auditor (read-only, /auditor portal
// only) must never reach. This is the global wall — it covers every page
// regardless of which auth helper that page happens to call. API routes are
// guarded separately (requireOrg redirects auditors; canEditAssessment denies
// them). `/account` and `/auditor` are intentionally NOT listed.
const AUDITOR_BLOCKED = [
  "/frameworks",
  "/sebi",
  "/dashboard",
  "/controls",
  "/compliance",
  "/governance",
  "/audit-readiness",
  "/trust",
  "/ai",
  "/reports",
  "/approvals",
  "/consultant",
  "/board",
  "/billing",
  "/admin",
  "/action-center",
  "/group",
  "/store",
  "/franchise",
];

function localeOf(pathname: string): string {
  const seg = pathname.split("/")[1];
  return routing.locales.includes(seg as (typeof routing.locales)[number])
    ? seg
    : routing.defaultLocale;
}

function stripLocale(pathname: string): string {
  const seg = pathname.split("/")[1];
  if (routing.locales.includes(seg as (typeof routing.locales)[number])) {
    return pathname.slice(seg.length + 1) || "/";
  }
  return pathname;
}

export default async function middleware(req: NextRequest) {
  // Edge-safe: getToken only decodes the JWT session cookie (no DB/bcrypt).
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: process.env.NODE_ENV === "production",
  });
  if (token?.role === "EXTERNAL_AUDITOR") {
    const path = stripLocale(req.nextUrl.pathname);
    if (AUDITOR_BLOCKED.some((p) => path === p || path.startsWith(p + "/"))) {
      const url = req.nextUrl.clone();
      url.pathname = `/${localeOf(req.nextUrl.pathname)}/auditor`;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  return intlMiddleware(req);
}

export const config = {
  // Match all pathnames except for API routes, Next internals, and files.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
