import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import type { Role } from "@prisma/client";
import { routing } from "./i18n/routing";
import { auth } from "@/auth";
import {
  generateCsrfToken,
  getCsrfToken,
  setCsrfCookie,
  validateCsrf,
} from "./lib/csrf";
import { addCors, corsPreflight } from "./lib/cors";
import { apiRateLimit, clientIp } from "./lib/rateLimit";
import {
  auditorWallDecision,
  isAuditorBlockedPath,
  isRateLimitExemptPath,
} from "./lib/proxy-wall";

const intlMiddleware = createMiddleware(routing);

// The member-only workspace prefixes (the external-auditor wall) live in
// src/lib/proxy-wall.ts, imported above (AUDITOR_BLOCKED /
// isAuditorBlockedPath / auditorWallDecision). REL-01: the proxy reads the
// session in-process and applies the fail-closed decision there.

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
 * REL-01: resolve the current Better Auth session role IN-PROCESS instead of
 * HTTP-calling the app's own /api/internal/session-role endpoint on every
 * request. The self-fetch shared one rate-limit bucket (100/min, so ~5–10
 * page views per minute per replica), had no timeout, and FAILED OPEN — a
 * transient 429/throw (or the `X-Forwarded-Proto: https` → `https://localhost`
 * URL bug) silently disabled the auditor wall.
 *
 * Better Auth stores the session token in a DB-backed cookie (session_data is
 * an encrypted cache, not a plain JWT), so the role must be resolved from the
 * cookie. `auth.api.getSession` does exactly what the internal route did,
 * but in-process: no loopback request, no shared bucket, no missing timeout.
 * A session cookie that fails to resolve is reported so the wall can fail
 * closed (see auditorWallDecision) rather than skip the redirect.
 */
const SESSION_COOKIE_MARKERS = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
];

async function getSessionRole(req: NextRequest): Promise<{
  role: Role | null;
  sessionUnreadable: boolean;
}> {
  // API routes are guarded separately (requireOrg / requireRole / role-scope);
  // the page wall below only applies to non-API requests.
  if (isProtectedApiPath(req.nextUrl.pathname)) {
    return { role: null, sessionUnreadable: false };
  }

  // The register's performance complaint was "runs for every page, RSC
  // navigation, prefetch and widget view, signed in or not". Anonymous
  // requests (no session cookie) need no I/O at all: the wall only ever
  // denies an unreadable *session*, and there is none here.
  const cookieHeader = req.headers.get("cookie") ?? "";
  const hasSessionCookie = SESSION_COOKIE_MARKERS.some((m) =>
    cookieHeader.includes(m),
  );
  if (!hasSessionCookie) return { role: null, sessionUnreadable: false };

  try {
    const result = await auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader }),
    });
    // A cookie was sent but the session did not resolve: unreadable
    // (expired, malformed, or a transient DB blip). On a member-only page
    // the wall fails closed on that — it must NOT read as "no session".
    const role: Role | null = result?.user
      ? ((result.user.role as Role | undefined) ?? null)
      : null;
    return { role, sessionUnreadable: !result?.user };
  } catch {
    // A read failure on a request that carried a session cookie is treated
    // as an unreadable session so the auditor wall fails closed.
    return { role: null, sessionUnreadable: true };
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

  // OPS-03: the Sentry browser-tunnel route (`tunnelRoute: "/monitoring"` in
  // next.config.ts). It must reach the generated tunnel handler directly —
  // the i18n middleware would otherwise 307 it to /en/monitoring (a 404),
  // silently dropping every browser error event. Not an API path, so it is
  // already exempt from the per-IP limiter; short-circuit before CSRF too,
  // because the Sentry JS SDK POSTs here without the app's CSRF header.
  if (pathname === "/monitoring") {
    return NextResponse.next();
  }

  // Handle CORS preflight early (before i18n / auth)
  if (isApi && req.method === "OPTIONS") {
    return corsPreflight(req.headers.get("origin") ?? "");
  }

  // Global API rate limit (per-IP, covers all API routes).
  // REL-02/REL-01: the health endpoint (uptime monitors arrive without an
  // X-Forwarded-For, so they would share one bucket and throttle each other)
  // and internal app routes are exempt.
  if (isApi && !isRateLimitExemptPath(stripLocale(pathname))) {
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

  // Auditor page blocking (REL-01). The session is resolved in-process
  // (getSessionRole above) and the decision is fail-closed: a member-only
  // workspace path reached by an external auditor goes to /auditor, and the
  // same path reached by a session that carried a cookie but could not be
  // read is denied — the old self-fetch wall silently skipped this redirect
  // on every transient error.
  if (!isApi) {
    const { role, sessionUnreadable } = await getSessionRole(req);
    const wall = auditorWallDecision({
      blocked: isAuditorBlockedPath(stripLocale(pathname)),
      role,
      sessionUnreadable,
    });
    if (wall.action === "redirect") {
      const url = req.nextUrl.clone();
      url.pathname = `/${localeOf(pathname)}${wall.to}`;
      url.search = "";
      return NextResponse.redirect(url);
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
