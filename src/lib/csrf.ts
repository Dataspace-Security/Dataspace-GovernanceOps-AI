/**
 * CSRF protection using double-submit cookie pattern.
 *
 * Flow:
 * 1. Middleware sets a csrf_token cookie on every response — it re-uses the
 *    existing cookie value so the token stays stable across requests.
 * 2. Frontend reads the cookie and sends it back as X-CSRF-Token header.
 * 3. API routes validate the header matches the cookie.
 *
 * IMPORTANT: The cookie must NOT be HttpOnly — JavaScript needs to read it
 * to echo it back as a header. This is the standard accepted pattern.
 */

import { randomBytes } from "crypto";

const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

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
 * Set CSRF cookie on the response. Call from middleware.
 *
 * @param response - The response to set the cookie on.
 * @param existingToken - Token value to set. If not provided, a fresh token is generated.
 */
export function setCsrfCookie(
  response: Response,
  existingToken?: string,
): void {
  const token = existingToken ?? generateCsrfToken();
  const isProd = process.env.NODE_ENV === "production";

  response.headers.append(
    "Set-Cookie",
    [
      `${COOKIE_NAME}=${token}`,
      "Path=/",
      // NOTE: NOT HttpOnly — JS must read this cookie for the double-submit pattern.
      "SameSite=Strict",
      isProd ? "Secure" : "",
      `Max-Age=${COOKIE_MAX_AGE}`,
    ]
      .filter(Boolean)
      .join("; "),
  );
}

/** Read CSRF token from a request's cookies. */
export function getCsrfToken(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) return null;

  const match = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));

  return match ? match.slice(COOKIE_NAME.length + 1) : null;
}

/** Build headers object with the CSRF token for state-changing requests. */
export function csrfHeaders(extra: Record<string, string> = {}): Record<string, string> {
  try {
    const m = typeof document !== "undefined"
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
