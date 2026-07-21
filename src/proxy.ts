import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getToken } from "next-auth/jwt";
import { routing } from "./i18n/routing";
import {
  generateCsrfToken,
  getStableCsrfToken,
  setCsrfCookie,
  validateCsrf,
} from "./lib/csrf";
import { addCors, corsPreflight } from "./lib/cors";
import { apiRateLimit, clientIp } from "./lib/rateLimit";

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

// NextAuth's own auth routes — exempt from our double-submit CSRF because
// NextAuth v5 handles its own CSRF via the /api/auth/csrf endpoint.
const AUTH_ROUTE_PREFIXES = new Set([
  "signin",
  "signup",
  "verify",
  "resend-verification",
  "callback",
  "providers",
  "csrf",
  "session",
  "onboarding",
]);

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

/**
 * Validate CSRF token using the shared secure helper.
 * Requests with a valid httpOnly NextAuth session cookie are exempt — the
 * session cookie itself cannot be read by client-side JS, so it provides
 * equivalent CSRF protection to the double-submit pattern.
 */
async function validateApiCsrf(req: NextRequest): NextResponse | null {
  // If the request has a valid session, the httpOnly session cookie protects
  // against CSRF — no double-submit token needed.
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: process.env.NODE_ENV === "production",
  });
  if (token?.uid) return null;

  const result = validateCsrf(req);
  if (result.ok) return null;
  return new NextResponse(
    JSON.stringify({ error: result.error ?? "CSRF check failed" }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  );
}

export default async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const isApi = pathname.startsWith("/api");

  // ── Handle CORS preflight early (before i18n / auth) ────────────
  if (isApi && req.method === "OPTIONS") {
    return corsPreflight(req.headers.get("origin") ?? "");
  }

  // ── Global API rate limit (per-IP, covers all API routes) ─────────
  if (isApi) {
    const ip = clientIp(req);
    const rl = apiRateLimit(ip);
    if (!rl.ok) {
      return new NextResponse(
        JSON.stringify({ error: "Too many requests" }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(rl.retryAfter),
          },
        },
      );
    }
  }

  // ── API route CSRF protection ────────────────────────────────────
  // Auth endpoints (signup, signin, verify, resend, callback, providers,
  // csrf) are exempt — NextAuth handles its own CSRF for those routes.
  // All other API routes require the double-submit X-CSRF-Token header.
  if (isApi) {
    const authPrefix = pathname
      .replace(/^\/api\/auth\//, "")
      .split("/")[0];
    if (!AUTH_ROUTE_PREFIXES.has(authPrefix)) {
      const csrfError = validateApiCsrf(req);
      if (csrfError) return csrfError;
    }
  }

  // ── Auditor page blocking ────────────────────────────────────────
  if (!isApi) {
    // Edge-safe: getToken only decodes the JWT session cookie (no DB/bcrypt).
    const token = await getToken({
      req,
      secret: process.env.AUTH_SECRET,
      secureCookie: process.env.NODE_ENV === "production",
    });
    if (token?.role === "EXTERNAL_AUDITOR") {
      const path = stripLocale(pathname);
      if (AUDITOR_BLOCKED.some((p) => path === p || path.startsWith(p + "/"))) {
        const url = req.nextUrl.clone();
        url.pathname = `/${localeOf(pathname)}/auditor`;
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
  }

  // ── Set CSRF cookie on every response ────────────────────────────
  // API routes must NOT go through i18n (they are locale-agnostic and
  // would otherwise be redirected to /<locale>/api/... and 404).
  const response = isApi ? NextResponse.next() : await intlMiddleware(req);

  // Issue CSRF cookie to all responses — authenticated users get a stable
  // token bound to their session; unauthenticated users get a fresh one.
  const authHeader = req.headers.get("cookie") || "";
  const hasSession =
    authHeader.includes("next-auth.session-token") ||
    authHeader.includes("__Secure-next-auth.session-token");

  if (hasSession) {
    const token = await getToken({
      req,
      secret: process.env.AUTH_SECRET,
      secureCookie: process.env.NODE_ENV === "production",
    });
    if (token?.uid) {
      const stable = getStableCsrfToken(token.uid);
      setCsrfCookie(response, stable);
    } else {
      setCsrfCookie(response);
    }
  } else {
    // Unauthenticated: issue a CSRF cookie so auth endpoints (signup, etc.)
    // have a cookie available when the frontend submits forms.
    setCsrfCookie(response);
  }

  // Add CORS headers to API responses.
  if (isApi) {
    addCors(response, req.headers.get("origin") ?? "");
  }

  return response;
}

export const config = {
  // Match all pathnames — API routes and pages, except Next internals.
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
