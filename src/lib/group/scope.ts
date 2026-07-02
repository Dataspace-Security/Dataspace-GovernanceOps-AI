import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { managedEntityCap } from "@/lib/group/entitlement";
import { groupAccessAllowed } from "@/lib/group/scope-rules";

/**
 * Server-side resolver for Option B group oversight. Resolves the signed-in
 * brand manager's *own* managed set (the franchise sub-tenant orgs they hold an
 * active engagement on) — read-only. Like edit-access.ts it NEVER mints a stray
 * org, so a manager with orgId set is handled correctly. Every child-org read
 * must still pass `assertManaged` against `managedOrgIds`.
 */

export type GroupScope =
  | {
      ok: true;
      userId: string;
      brandOrgId: string;
      cap: number;
      managedOrgIds: string[];
    }
  | { ok: false; status: number; error: string };

export async function requireGroupScope(): Promise<GroupScope> {
  const user = await requireUser();
  if (!user.orgId) {
    return { ok: false, status: 403, error: "No organisation" };
  }
  const cap = await managedEntityCap(user.orgId);
  if (!groupAccessAllowed(user.role, cap)) {
    return { ok: false, status: 403, error: "Group oversight not enabled" };
  }
  // The managed set is the manager's OWN active engagements — never a role-wide
  // "all orgs" query — so two brands never see each other's franchises.
  const managedOrgIds = (
    await prisma.clientEngagement.findMany({
      where: { consultantUserId: user.id, status: "active" },
      select: { clientOrgId: true },
    })
  ).map((e) => e.clientOrgId);

  return {
    ok: true,
    userId: user.id,
    brandOrgId: user.orgId,
    cap,
    managedOrgIds,
  };
}
