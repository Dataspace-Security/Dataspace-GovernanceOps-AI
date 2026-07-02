import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isAuditor, canAuditFramework } from "@/lib/auditor-rbac";

/**
 * DB-backed external-auditor authorization. Mirrors src/lib/consultant.ts but
 * for a per-org, read-only role. CRITICAL: every helper resolves access from
 * AuditorScope rows + the user's own orgId via requireUser() — never
 * requireOrg() (which would either mint a stray org or, worse, hand the auditor
 * the editable workspace).
 */

/** The signed-in user if they are an external auditor; else redirect home. */
export async function requireAuditor() {
  const user = await requireUser();
  if (!isAuditor(user.role) && user.role !== "SUPER_ADMIN") {
    const locale = await getLocale();
    redirect(`/${locale}/dashboard`);
  }
  return user;
}

export type AuditorScopeRow = { framework: string; orgId: string };

/** The framework keys (+ org) this auditor is scoped to, within their org. */
export async function getAuditorScopes(
  userId: string,
): Promise<AuditorScopeRow[]> {
  return prisma.auditorScope.findMany({
    where: { userId },
    orderBy: { framework: "asc" },
    select: { framework: true, orgId: true },
  });
}

/**
 * Page guard: assert the signed-in auditor may view `framework` in their own
 * org. Returns { user, orgId, framework }; redirects to /auditor on any miss.
 */
export async function requireAuditorFramework(framework: string) {
  const user = await requireAuditor();
  const scopes = await getAuditorScopes(user.id);
  const orgId = user.orgId ?? scopes[0]?.orgId ?? null;
  const ok =
    !!orgId &&
    canAuditFramework(
      user.role,
      user.orgId,
      scopes.map((s) => s.framework),
      orgId,
      framework,
    );
  if (!ok || !orgId) {
    const locale = await getLocale();
    redirect(`/${locale}/auditor`);
  }
  return { user, orgId, framework };
}

export type AuditorAuth =
  | { user: Awaited<ReturnType<typeof requireUser>>; orgId: string }
  | { error: string; status: number };

/**
 * API guard: like requireAuditorFramework but returns an error tuple (JSON 403)
 * instead of redirecting — for the findings write endpoints.
 */
export async function authorizeAuditorFramework(
  framework: string,
): Promise<AuditorAuth> {
  const user = await requireUser();
  if (!isAuditor(user.role) && user.role !== "SUPER_ADMIN") {
    return { error: "Forbidden", status: 403 };
  }
  const scopes = await getAuditorScopes(user.id);
  const orgId = user.orgId ?? scopes[0]?.orgId ?? null;
  if (
    !orgId ||
    !canAuditFramework(
      user.role,
      user.orgId,
      scopes.map((s) => s.framework),
      orgId,
      framework,
    )
  ) {
    return { error: "Forbidden", status: 403 };
  }
  return { user, orgId };
}
