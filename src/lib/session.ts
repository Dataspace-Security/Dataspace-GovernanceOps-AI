import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";
import { roleRank, hasRole } from "@/lib/utils";
import { NextResponse } from "next/server";

export { roleRank, hasRole };

export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

export class UnauthenticatedError extends Error {
  constructor() {
    super("Unauthenticated");
    this.name = "UnauthenticatedError";
  }
}

export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

/** Redirects to the localized login page if not signed in. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    const locale = await getLocale();
    redirect(`/${locale}/login`);
  }
  return user;
}

/**
 * Returns the user if they meet the minimum role.
 * - Server components: throws ForbiddenError (caught by error boundary)
 * - API routes: use withApiAuth() to convert to a 403 JSON response.
 */
export async function requireRole(min: Role) {
  const user = await requireUser();
  if (roleRank[user.role] < roleRank[min]) {
    throw new ForbiddenError();
  }
  return user;
}

/**
 * Wraps a Next.js route handler with auth + role enforcement.
 * Converts ForbiddenError → 403 JSON, UnauthenticatedError → 401 JSON.
 *
 * Usage:
 *   export const POST = withApiAuth("ADMIN", async (req, { params }, user) => {
 *     ...
 *     return NextResponse.json({ ok: true });
 *   });
 */
export function withApiAuth<T extends unknown[]>(
  min: Role,
  handler: (
    req: Request,
    ...rest: T
  ) => Promise<Response> | Response,
  opts: { allowNoOrg?: boolean } = {},
) {
  return async (req: Request, ...rest: T) => {
    try {
      const user = await requireRole(min);
      if (!opts.allowNoOrg && !user.orgId && min !== "VISITOR") {
        return NextResponse.json(
          { error: "No organisation" },
          { status: 400 },
        );
      }
      return await handler(req, ...rest);
    } catch (e) {
      if (e instanceof ForbiddenError) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (e instanceof UnauthenticatedError) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
      }
      throw e;
    }
  };
}
