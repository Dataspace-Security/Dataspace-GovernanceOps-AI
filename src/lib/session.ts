import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";
import { roleRank, hasRole } from "@/lib/utils";
import { NextResponse } from "next/server";
import { writeAudit } from "./audit";

export { roleRank, hasRole };

// ── Extended user type ───────────────────────────────────────────
// Better Auth's `User` type only contains the base columns (id, email,
// name, image, emailVerified, createdAt, updatedAt).  Our Prisma User
// model adds `role`, `orgId`, and `locale` — we extend the type here
// so every helper in this module (and its callers) sees the full shape.
export interface BetterAuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name?: string | null;
  image?: string | null;
  role: Role;
  orgId: string | null;
  locale: string;
  createdAt: Date;
  updatedAt: Date;
}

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

export async function getCurrentUser(): Promise<BetterAuthUser | null> {
  // Pass request cookies so Better Auth can verify the HMAC-signed
  // session_token cookie and resolve the user from the database.
  // cookies() works in both server components and API route handlers.
  const result = await auth.api.getSession({
    headers: new Headers({ cookie: (await cookies()).toString() }),
  });
  if (!result?.user) return null;
  const u = result.user as BetterAuthUser;
  return {
    id: u.id,
    email: u.email,
    emailVerified: u.emailVerified,
    name: u.name,
    image: u.image,
    role: u.role ?? "MEMBER",
    orgId: u.orgId ?? null,
    locale: u.locale ?? "en",
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

/** Redirects to the localized login page if not signed in. */
export async function requireUser(): Promise<BetterAuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    const locale = await getLocale();
    redirect(`/${locale}/login`);
  }
  return user;
}

/**
 * Returns the user if they meet the minimum role.
 */
export async function requireRole(min: Role): Promise<BetterAuthUser> {
  const user = await requireUser();
  if (roleRank[user.role as Role] < roleRank[min]) {
    throw new ForbiddenError();
  }
  return user;
}

/**
 * Returns the user if they meet the minimum role, or null if not.
 */
export async function requireRoleOrNull(
  min: Role,
): Promise<BetterAuthUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  if (roleRank[user.role as Role] < roleRank[min]) return null;
  return user;
}

/**
 * Roles that operate outside a single organisation (no orgId on the user row).
 */
const ORGLESS_ROLES: ReadonlySet<Role> = new Set([
  "CONSULTANT",
  "EXTERNAL_AUDITOR",
]);

/**
 * Wraps a Next.js route handler with auth + role enforcement.
 */
export function withApiAuth<T extends unknown[]>(
  min: Role,
  handler: (req: Request, ...rest: T) => Promise<Response> | Response,
  opts: { allowNoOrg?: boolean } = {},
) {
  return async (req: Request, ...rest: T) => {
    try {
      const user = await requireRole(min);
      if (
        !opts.allowNoOrg &&
        !user.orgId &&
        !ORGLESS_ROLES.has(user.role as Role)
      ) {
        return NextResponse.json({ error: "No organisation" }, { status: 400 });
      }
      return await handler(req, ...rest);
    } catch (e) {
      if (e instanceof ForbiddenError) {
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
 * Returns the user object or an error tuple — for API routes.
 */
export async function requireApiRole(min: Role) {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };
  if (roleRank[user.role as Role] < roleRank[min]) {
    return { error: "Forbidden", status: 403 as const };
  }
  if (!user.orgId && !ORGLESS_ROLES.has(user.role as Role)) {
    return { error: "No organisation", status: 400 as const };
  }
  return { user };
}
