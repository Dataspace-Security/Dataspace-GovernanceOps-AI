/**
 * CSRF protection using double-submit cookie pattern.
 *
 * Flow:
 * 1. Middleware sets a random CSRF token cookie on every response.
 * 2. Frontend reads the cookie and sends it back as X-CSRF-Token header.
 * 3. API routes validate the header matches the cookie.
 *
 * This works because an attacker cannot read the cookie from a different origin,
 * so they cannot forge the header.
 */

import { randomBytes } from "crypto";

const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

/** Generate a random CSRF token. */
export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/** Set CSRF cookie on the response. Call from middleware or layout. */
export function setCsrfCookie(response: Response): void {
  const token = generateCsrfToken();
  const isProd = process.env.NODE_ENV === "production";

  response.headers.append(
    "Set-Cookie",
    [
      `${COOKIE_NAME}=${token}`,
      `Path=/`,
      `HttpOnly`,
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
export function validateCsrf(request: Request): { ok: boolean; error?: string } {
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
