import { NextResponse } from "next/server";

/**
 * Wraps an API route handler with a wall-clock timeout.
 *
 * Usage in a Next.js route file:
 *   export const POST = withRouteTimeout(async (req) => { ... }, 30_000);
 */
export function withRouteTimeout(
  handler: (req: Request) => Promise<NextResponse>,
  ms: number,
): (req: Request) => Promise<NextResponse> {
  return withTimeout(handler, ms);
}

function withTimeout(
  handler: (req: Request) => Promise<NextResponse>,
  ms: number,
): (req: Request) => Promise<NextResponse> {
  return async (req: Request): Promise<NextResponse> => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    try {
      return await Promise.race([
        handler(req),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(new Error(`Route timed out after ${ms}ms`));
          }, ms);
        }),
      ]);
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  };
}
