/**
 * Generic API route guards. Apply these at the top of every API handler to
 * harden endpoints without per-route boilerplate.
 */
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { rateLimit } from "@/lib/rateLimit";

export const MAX_JSON_BODY_BYTES = 256 * 1024; // 256 KB default
export const MAX_UPLOAD_BODY_BYTES = 10 * 1024 * 1024; // 10 MB for file uploads

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Reject state-changing requests that exceed the JSON size budget.
 * Use MAX_UPLOAD_BODY_BYTES for file-upload routes.
 */
export function limitBodySize(
  req: Request,
  limit = MAX_JSON_BODY_BYTES,
): NextResponse | null {
  if (SAFE_METHODS.has(req.method)) return null;

  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > limit) {
    return NextResponse.json(
      { error: "Request body too large" },
      { status: 413 },
    );
  }
  return null;
}

/**
 * Apply a per-user rate limit. Pass a route-specific key prefix to avoid
 * colliding with other routes' buckets.
 */
export function rateLimitRoute(
  routeKey: string,
  userId: string,
  limit = 60,
  windowMs = 60_000,
): NextResponse | null {
  const rl = rateLimit(`${routeKey}:${userId}`, limit, windowMs);
  if (!rl.ok) {
    return NextResponse.json(
      {
        error: "Too many requests. Slow down.",
        retryAfter: rl.retryAfter,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }
  return null;
}

/**
 * All-in-one: call this from POST/PUT/PATCH/DELETE handlers right after auth
 * but before parsing the body.
 */
export function guardWrite(
  req: Request,
  routeKey: string,
  userId: string,
  limit = 60,
): NextResponse | null {
  const body = limitBodySize(req);
  if (body) return body;
  return rateLimitRoute(routeKey, userId, limit);
}

/**
 * Wrap a Next.js Route handler so it runs inside an ErrorBoundary-ish try/catch.
 * The error is logged with full detail on the server, but the client receives
 * only a sanitized message + 500. Never leak stack traces or Prisma errors.
 */
export function safeHandler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error("[API_ERROR]", err);

      // Use Prisma error codes (stable across versions) instead of
      // string matching on err.message (fragile).
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        switch (err.code) {
          case "P2002": // Unique constraint violation
            return NextResponse.json(
              { error: "Resource already exists" },
              { status: 409 },
            );
          case "P2025": // Record not found
          case "P2003": // Foreign key constraint
            return NextResponse.json(
              { error: "Referenced resource not found" },
              { status: 400 },
            );
        }
      }

      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 },
      );
    }
  };
}
