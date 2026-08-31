import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";
import { roleRank, hasRole } from "@/lib/utils";
import { NextResponse } from "next/server";
import { writeAudit } from "./audit";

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
 * Returns the user if they meet the minimum role. For orgless roles
 * (CONSULTANT, EXTERNAL_AUDITOR) the orgId check is skipped automatically.
 * Returns null (not an error) when the role check fails — useful when you want
 * to branch rather than throw.
 */
export async function requireRoleOrNull(
  min: Role,
): Promise<Awaited<ReturnType<typeof requireUser>> | null> {
  const user = await requireUser();
  if (roleRank[user.role] < roleRank[min]) return null;
  return user;
}

/**
 * Roles that operate outside a single organisation (no orgId on the user row).
 * CONSULTANT authorises per ClientEngagement; EXTERNAL_AUDITOR lives in the
 * read-only /auditor portal. Both must never fall through to the org-minting
 * branch in requireOrg().
 */
const ORGLESS_ROLES: ReadonlySet<Role> = new Set([
  "CONSULTANT",
  "EXTERNAL_AUDITOR",
]);

/**
 * Wraps a Next.js route handler with auth + role enforcement.
 * Converts ForbiddenError → 403 JSON, UnauthenticatedError → 401 JSON.
 * For orgless roles (CONSULTANT, EXTERNAL_AUDITOR) the orgId check is
 * automatically skipped.
 *
 * Usage:
 *   export const POST = withApiAuth("ADMIN", async (req, { params }, user) => {
 *     ...
 *     return NextResponse.json({ ok: true });
 *   });
 *
 *   // Allow orgless roles (consultants, auditors) through:
 *   export const POST = withApiAuth("MEMBER", handler, { allowNoOrg: true });
 */
export function withApiAuth<T extends unknown[]>(
  min: Role,
  handler: (req: Request, ...rest: T) => Promise<Response> | Response,
  opts: { allowNoOrg?: boolean } = {},
) {
  return async (req: Request, ...rest: T) => {
    try {
      const user = await requireRole(min);
      if (!opts.allowNoOrg && !user.orgId && !ORGLESS_ROLES.has(user.role)) {
        return NextResponse.json({ error: "No organisation" }, { status: 400 });
      }
      return await handler(req, ...rest);
    } catch (e) {
      if (e instanceof ForbiddenError) {
        // Log the forbidden attempt for audit trail
        try {
          const u = await getCurrentUser();
          await writeAudit(
            u?.id ?? "unknown",
            "access.forbidden",
            req.method + " " + new URL(req.url).pathname,
            { role: u?.role ?? "unknown" },
          );
        } catch {
          // never let audit logging break the response
        }
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (e instanceof UnauthenticatedError) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
      }
      throw e;
    }
  };
}

/**
 * Symmetric to requireAdminApi in src/lib/admin.ts but for any minimum role.
 * Returns the user object or an error tuple — for API routes that don't use
 * withApiAuth.  Skips orgId check for orgless roles.
 */
export async function requireApiRole(min: Role) {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };
  if (roleRank[user.role] < roleRank[min]) {
    return { error: "Forbidden", status: 403 as const };
  }
  if (!user.orgId && !ORGLESS_ROLES.has(user.role)) {
    return { error: "No organisation", status: 400 as const };
  }
  return { user };
}
