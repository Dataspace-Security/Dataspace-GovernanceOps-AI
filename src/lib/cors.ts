import { NextResponse } from "next/server";

/**
 * CORS configuration.
 *
 * Set CORS_ORIGIN in .env to a comma-separated list of allowed origins
 * (e.g. "https://app.client.com,https://admin.client.com").
 *
 * WARNING: In production, CORS_ORIGIN must be set to explicit origins.
 * The wildcard "*" is rejected when credentials (cookies, auth headers)
 * are present — this is a forcing function to prevent accidentally
 * leaving the API open to credentialed requests from any origin.
 */

const ORIGIN = process.env.CORS_ORIGIN ?? "*";
const METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const HEADERS = "Content-Type, Authorization, X-CSRF-Token";
const isProd = process.env.NODE_ENV === "production";

/**
 * Return CORS headers for the given origin.
 * Returns an empty object when the origin is not allowed (no partial headers).
 */
export function corsHeaders(origin: string): Record<string, string> {
  if (!origin) return {};

  if (ORIGIN === "*") {
    if (isProd) {
      // Production with wildcard: fail-closed. Operator must configure
      // explicit origins.
      return {};
    }
    // Dev/staging: allow wildcard but do NOT set Allow-Credentials.
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": METHODS,
      "Access-Control-Allow-Headers": HEADERS,
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
  }

  const allowed = ORIGIN.split(",").map((o) => o.trim());
  if (allowed.includes(origin)) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": METHODS,
      "Access-Control-Allow-Headers": HEADERS,
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
  }

  // Origin not in allow-list — send no CORS headers at all.
  return {};
}

export function corsPreflight(origin: string): NextResponse {
  const headers = corsHeaders(origin);
  if (!Object.keys(headers).length) {
    return new NextResponse(null, { status: 403 });
  }

  // Only allow credentials for explicitly configured origins.
  const isExplicit = process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== "*";

  return new NextResponse(null, {
    status: 204,
    headers: {
      ...headers,
      ...(isExplicit
        ? { "Access-Control-Allow-Credentials": "true" }
        : {}),
    },
  });
}

export function addCors(response: NextResponse, origin: string): NextResponse {
  const headers = corsHeaders(origin);
  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  // Mirror the Allow-Credentials header on the actual response (not just
  // preflight). Browsers require it on both for credentialed requests.
  const isExplicit = process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== "*";
  if (isExplicit && Object.keys(headers).length > 0) {
    response.headers.set("Access-Control-Allow-Credentials", "true");
  }
  return response;
}
