import "server-only";

import { prisma } from "@/lib/prisma";
import { managedEntityCap } from "@/lib/group/entitlement";
import { decideLanding, type Landing } from "@/lib/auth-landing-rules";

/**
 * Resolves where a signed-in user should land, reading the hierarchy inputs
 * fresh from the database (role / org / store may have changed since the
 * session was issued, e.g. an admin just assigned a store).
 */
export async function resolveLanding(userId: string): Promise<Landing | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      orgId: true,
      storeLocationId: true,
      emailVerified: true,
      org: { select: { name: true, billingPhone: true } },
    },
  });
  if (!user) return null;

  const groupCap =
    user.orgId && (user.role === "ADMIN" || user.role === "SUPER_ADMIN")
      ? await managedEntityCap(user.orgId).catch(() => 0)
      : 0;

  const { org, ...rest } = user;
  return decideLanding({
    ...rest,
    groupCap,
    orgName: org?.name ?? null,
    orgBillingPhone: org?.billingPhone ?? null,
  });
}
