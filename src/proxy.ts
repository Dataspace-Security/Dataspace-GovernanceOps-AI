import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import {
  generateCsrfToken,
  getCsrfToken,
  setCsrfCookie,
  validateCsrf,
} from "./lib/csrf";
import { addCors, corsPreflight } from "./lib/cors";
import { apiRateLimit, clientIp } from "./lib/rateLimit";

const intlMiddleware = createMiddleware(routing);

// Member-only workspace prefixes an external auditor (read-only, /auditor portal
// only) must never reach. This is the global wall - it covers every page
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

// Better Auth auth route prefixes - exempt from our double-submit CSRF because
// Better Auth handles its own CSRF for those routes.
const AUTH_ROUTE_PREFIXES = new Set([
  "signin",
  "signup",
  "lookup",
  "password-check",
  "landing",
  "invite",
  "verify",
  "resend-verification",
  "callback",
  "providers",
  "csrf",
  "session",
  "onboarding",
  "signout",
  "delete-user",
  "link-account",
  "unlink-account",
  "update-profile",
  "change-password",
]);

// Internal endpoints called by the proxy middleware itself — exempt from
// CSRF because there is no browser form submitting to them.
const CSRF_EXEMPT_API_PREFIXES = [
  "/api/auth/",
  "/api/internal/",
  "/api/payments/webhook",
  "/api/payments/webhook/cashfree",
  // Cashfree hosted checkout POSTs here after mandate auth (no browser CSRF header).
  "/api/billing/cashfree-return",
  "/api/cron/",
  "/api/consent-manager/",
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

function isProtectedApiPath(pathname: string): boolean {
  const apiPath = stripLocale(pathname);
  return pathname.startsWith("/api") || apiPath.startsWith("/api");
}

function isCsrfExemptApiPath(pathname: string): boolean {
  const apiPath = stripLocale(pathname);
  return CSRF_EXEMPT_API_PREFIXES.some((prefix) => apiPath.startsWith(prefix));
}

/**
 * Resolve the current Better Auth session by calling its internal session
 * endpoint. This is the only reliable way to get user role in the proxy
 * because Better Auth stores the session token in a DB-backed cookie
 * (session_data is an encrypted cache, not a plain JWT).
 */
const INTERNAL_ROUTE_PREFIX = "/api/internal/";

async function getSessionRole(req: NextRequest): Promise<string | null> {
  // Guard: if the current request IS an internal route, skip to avoid
  // recursion (the internal route handler calls auth.api.getSession
  // directly, it doesn't need the proxy to enrich it further).
  const pathname = req.nextUrl.pathname;
  if (pathname.startsWith(INTERNAL_ROUTE_PREFIX)) return null;

  try {
    const url = new URL(req.url);
    const sessionRes = await fetch(
      new URL(INTERNAL_ROUTE_PREFIX + "session-role", url.origin).toString(),
      {
        headers: { cookie: req.headers.get("cookie") ?? "" },
        // Edge runtime: no-cache to get fresh role after org changes.
        cache: "no-store",
      },
    );
    if (!sessionRes.ok) return null;
    const data = await sessionRes.json().catch(() => ({}));
    return data?.role ?? null;
  } catch {
    return null;
  }
}

/**
 * Validate CSRF token using the shared secure helper.
 * The double-submit pattern (cookie + header) provides defense-in-depth
 * CSRF protection equivalent to checking session cookies.
 */
async function validateApiCsrf(req: NextRequest): Promise<NextResponse | null> {
  const result = validateCsrf(req);
  if (result.ok) return null;
  return new NextResponse(
    JSON.stringify({ error: result.error ?? "CSRF check failed" }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  );
}

export default async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const isApi = isProtectedApiPath(pathname);
  // Public embed pages (/embed/notice/…, /embed/consent/…) are non-localized
  // standalone widgets. They must skip the i18n middleware — otherwise it
  // redirects /embed/… to /<locale>/embed/…, which has no route and renders the
  // 404 page (with full site header/footer) inside the customer's iframe.
  const isEmbed = pathname === "/embed" || pathname.startsWith("/embed/");

  // Handle CORS preflight early (before i18n / auth)
  if (isApi && req.method === "OPTIONS") {
    return corsPreflight(req.headers.get("origin") ?? "");
  }

  // Global API rate limit (per-IP, covers all API routes)
  if (isApi) {
    const ip = clientIp(req);
    const rl = apiRateLimit(ip);
    if (!rl.ok) {
      return new NextResponse(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rl.retryAfter),
        },
      });
    }
  }

  // API route CSRF protection
  // Auth endpoints (signup, signin, verify, resend, callback, providers,
  // csrf) are exempt - Better Auth handles its own CSRF for those routes.
  // Signed webhooks and cron jobs are exempt because they authenticate with
  // signatures or bearer tokens rather than browser cookies.
  // All other API routes require the double-submit X-CSRF-Token header.
  if (isApi && !isCsrfExemptApiPath(pathname)) {
    const authPrefix = stripLocale(pathname)
      .replace(/^\/api\/auth\//, "")
      .split("/")[0];
    if (!AUTH_ROUTE_PREFIXES.has(authPrefix)) {
      const csrfError = await validateApiCsrf(req);
      if (csrfError) return csrfError;
    }
  }

  // Auditor page blocking
  if (!isApi) {
    const role = await getSessionRole(req);
    if (role === "EXTERNAL_AUDITOR") {
      const path = stripLocale(pathname);
      if (AUDITOR_BLOCKED.some((p) => path === p || path.startsWith(p + "/"))) {
        const url = req.nextUrl.clone();
        url.pathname = `/${localeOf(pathname)}/auditor`;
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
  }

  // Set CSRF cookie on every response.
  // API routes must NOT go through i18n (they are locale-agnostic and
  // would otherwise be redirected to /<locale>/api/... and 404).
  const response =
    isApi || isEmbed ? NextResponse.next() : await intlMiddleware(req);

  // Issue CSRF cookie on every response - re-use the existing value so the
  // double-submit pair (cookie + X-CSRF-Token header) remains stable across
  // requests. Only generate a fresh token when the browser has none yet.
  const existingCsrf = getCsrfToken(req);
  const csrfToken = existingCsrf ?? generateCsrfToken();
  setCsrfCookie(response, csrfToken, req.headers);

  // Add CORS headers to API responses.
  if (isApi) {
    addCors(response, req.headers.get("origin") ?? "");
  }

  return response;
}

export const config = {
  // Match all pathnames - API routes and pages, except Next internals.
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
