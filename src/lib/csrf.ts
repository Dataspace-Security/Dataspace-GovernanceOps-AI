/**
 * CSRF protection using double-submit cookie pattern.
 *
 * Flow:
 * 1. Middleware sets a random CSRF token cookie on every response.
 * 2. Frontend reads the cookie and sends it back as X-CSRF-Token header.
 * 3. API routes validate the header matches the cookie.
 *
 * IMPORTANT: The cookie must NOT be HttpOnly — JavaScript needs to read it
 * to echo it back as a header. This is the standard accepted pattern.
 *
 * A stable token per session is maintained via getStableCsrfToken(uid),
 * which stores one token per user ID and reuses it across requests.
 */

import { randomBytes } from "crypto";

const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

// Stable per-user tokens so the cookie doesn't flip on every request.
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
 * @param existingToken - Optional stable token to reuse. If not provided, a fresh token is generated.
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
      `Path=/`,
      // NOTE: NOT HttpOnly — JS must read this cookie for the double-submit pattern.
      `SameSite=Strict`,
      isProd ? `Secure` : "",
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

/** Validate that the request carries a valid CSRF token. */
export function validateCsrf(
  request: Request,
): { ok: boolean; error?: string } {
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
