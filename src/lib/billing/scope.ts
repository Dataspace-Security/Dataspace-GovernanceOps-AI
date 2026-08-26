import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasRole } from "@/lib/utils";

/**
 * Resolve which orgId the caller may read billing data for.
 * - SUPER_ADMIN: reads ?orgId= if supplied, otherwise own org.
 * - ADMIN: own org only.
 */
export async function resolveBillingOrgId(
  req: Request,
): Promise<{ userId: string; orgId: string; isSuperAdmin: boolean }> {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      throw new Error("FORBIDDEN");
    }
    throw e;
  }
  if (!user.orgId) {
    throw new Error("NO_ORG");
  }

  const isSuperAdmin = hasRole(user.role, "SUPER_ADMIN");
  if (!isSuperAdmin) {
    return { userId: user.id, orgId: user.orgId, isSuperAdmin: false };
  }

  // SUPER_ADMIN: allow cross-org query via ?orgId=
  const { searchParams } = new URL(req.url);
  const targetOrgId = searchParams.get("orgId");
  if (targetOrgId && targetOrgId !== user.orgId) {
    // Verify the target org exists
    const org = await prisma.organization.findUnique({
      where: { id: targetOrgId },
      select: { id: true },
    });
    if (!org) {
      throw new Error("ORG_NOT_FOUND");
    }
    return { userId: user.id, orgId: targetOrgId, isSuperAdmin: true };
  }

  return { userId: user.id, orgId: user.orgId, isSuperAdmin: true };
}
