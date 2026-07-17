import { NextResponse } from "next/server";

/**
 * CORS configuration.
 *
 * Set CORS_ORIGIN in .env to a comma-separated list of allowed origins
 * (e.g. "https://app.client.com,https://admin.client.com").
 * Defaults to "*" which allows all origins — override in production.
 */

const ORIGIN = process.env.CORS_ORIGIN ?? "*";
const METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const HEADERS = "Content-Type, Authorization, X-CSRF-Token";

/**
 * Return CORS headers for the given origin.
 * Returns an empty object when the origin is not allowed (so addCors
 * is a no-op — no partial headers leak to the client).
 */
export function corsHeaders(origin: string): Record<string, string> {
  if (ORIGIN === "*") {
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
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...headers,
      "Access-Control-Allow-Credentials": "true",
    },
  });
}

export function addCors(response: NextResponse, origin: string): NextResponse {
  const headers = corsHeaders(origin);
  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}
