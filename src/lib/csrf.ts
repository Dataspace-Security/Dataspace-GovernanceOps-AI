/**
 * CSRF protection using double-submit cookie pattern.
 *
 * Flow:
 * 1. Proxy sets a csrf_token cookie on every response and reuses the
 *    existing cookie value so the token stays stable across requests.
 * 2. Frontend reads the cookie and sends it back as X-CSRF-Token.
 * 3. API routes validate that the header matches the cookie.
 *
 * IMPORTANT: The cookie must NOT be HttpOnly. JavaScript needs to read it
 * to echo it back as a header.
 */

import { randomBytes } from "crypto";

const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

type WritableCookie = {
  name: string;
  value: string;
  path?: string;
  sameSite?: "strict" | "lax" | "none";
  secure?: boolean;
  maxAge?: number;
  httpOnly?: boolean;
  domain?: string;
};

type CookieWritableResponse = Response & {
  cookies?: {
    set: (cookie: WritableCookie) => void;
  };
};

type CookieReadableRequest = Request & {
  cookies?: {
    get: (name: string) => { value?: string } | undefined;
  };
};

// Stable per-user tokens (in-memory; survives serverless cold starts via cookie).
const stableTokens = new Map<string, { token: string; expires: number }>();

/** Generate a random CSRF token. */
export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Return a stable CSRF token for a given user/session ID.
 * Reuses the existing token if it hasn't expired, otherwise generates a new one.
 */
export function getStableCsrfToken(uid: string): string {
  const now = Date.now();
  const existing = stableTokens.get(uid);
  if (existing && existing.expires > now) {
    return existing.token;
  }
  const token = generateCsrfToken();
  stableTokens.set(uid, { token, expires: now + COOKIE_MAX_AGE * 1000 });
  return token;
}

/**
 * Set CSRF cookie on the response.
 *
 * The proxy and auth routes both call this on NextResponse objects, which expose
 * the cookie API. The fallback header path keeps the helper safe if a plain
 * Response is ever passed in tests.
 */
export function setCsrfCookie(
  response: CookieWritableResponse,
  existingToken?: string,
  reqHeaders?: Headers,
): void {
  const token = existingToken ?? generateCsrfToken();
  const isProd = process.env.NODE_ENV === "production";

  // When behind a reverse proxy (Coolify, Vercel, Cloudflare, nginx, etc.)
  // the app may receive cross-origin requests (Razorpay iframe, analytics,
  // embedded surfaces).  Lax cookies are stripped on cross-origin POSTs, so
  // JavaScript cannot read the token and the double-submit check fails.
  // Detect the proxy at runtime via the standard X-Forwarded-Proto header
  // (set by every major reverse proxy when it terminates TLS) and switch
  // to SameSite=None + Secure so the cookie survives cross-origin delivery.
  // Detect proxy/runtime production via multiple signals:
  // - Vercel / Coolify platform env vars
  // - Coolify-specific env vars (not COOLIFY=1, which Coolify never sets)
  // - Standard Forwarded header (e.g. "proto=https" from traefik/nginx/Caddy)
  // - CF-Visitor header (Cloudflare tunnel — always HTTPS)
  // When any of these are present, assume we're behind a TLS-terminating
  // reverse proxy and use SameSite=None + Secure so the cookie survives
  // cross-origin delivery from the proxy's perspective.
  const viaProxy =
    process.env.VERCEL === "1" ||
    process.env.NEXT_PUBLIC_VERCEL_URL !== undefined ||
    process.env.COOLIFY_RESOURCE_UUID !== undefined ||
    process.env.COOLIFY_URL !== undefined ||
    (reqHeaders?.get("forwarded")?.toLowerCase().includes("proto=https") ??
      false) ||
    (reqHeaders?.get("x-forwarded-proto")?.toLowerCase().includes("https") ??
      false) ||
    (reqHeaders?.get("cf-visitor")?.includes('"scheme":"https"') ?? false);

  const sameSite: "strict" | "lax" | "none" =
    isProd && viaProxy ? "none" : "lax";

  if (response.cookies?.set) {
    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      path: "/",
      sameSite,
      secure: isProd,
      maxAge: COOKIE_MAX_AGE,
    });
    return;
  }

  response.headers.append(
    "Set-Cookie",
    [
      `${COOKIE_NAME}=${token}`,
      "Path=/",
      `SameSite=${sameSite === "none" ? "None" : "Lax"}`,
      isProd ? "Secure" : "",
      `Max-Age=${COOKIE_MAX_AGE}`,
    ]
      .filter(Boolean)
      .join("; "),
  );
}

/** Read CSRF token from a request's cookies. */
export function getCsrfToken(request: Request): string | null {
  const requestWithCookies = request as CookieReadableRequest;
  const token = requestWithCookies.cookies?.get(COOKIE_NAME)?.value ?? null;
  if (token) return token;

  const cookie = request.headers.get("cookie");
  if (!cookie) return null;

  const match = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));

  return match ? match.slice(COOKIE_NAME.length + 1) : null;
}

/** Build headers object with the CSRF token for state-changing requests. */
export function csrfHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  try {
    const m =
      typeof document !== "undefined"
        ? document.cookie.match(/(?:^|; )csrf_token=([^;]+)/)
        : null;
    const token = m ? decodeURIComponent(m[1]) : null;
    return token ? { "x-csrf-token": token, ...extra } : extra;
  } catch {
    return extra;
  }
}

/** Validate that the request carries a valid CSRF token. */
export function validateCsrf(request: Request): {
  ok: boolean;
  error?: string;
} {
  if (isSafeMethod(request.method)) {
    return { ok: true };
  }

  const cookieToken = getCsrfToken(request);
  const headerToken = request.headers.get(HEADER_NAME);

  if (!cookieToken || !headerToken) {
    return { ok: false, error: "Missing CSRF token" };
  }

  if (cookieToken !== headerToken) {
    return { ok: false, error: "Invalid CSRF token" };
  }

  return { ok: true };
}

function isSafeMethod(method: string): boolean {
  return ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}
