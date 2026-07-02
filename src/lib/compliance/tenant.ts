import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { orgAccessDecision } from "./org-access";

/**
 * Resolve the current user and their organisation, auto-provisioning a personal
 * org for normal users who don't have one yet. This is the single chokepoint
 * that walls org-less roles out of every org-internal page + API:
 *  - External auditors are read-only and live in the /auditor portal.
 *  - Consultants are org-less by design — they authorise per client via
 *    ClientEngagement, never through org membership. Both are redirected here
 *    (see orgAccessDecision) BEFORE the org-minting branch, so they can never
 *    silently mint a stray "…'s organisation".
 * Tenant scope for every compliance query is the returned `orgId`.
 */
export async function requireOrg() {
  const user = await requireUser();
  const decision = orgAccessDecision(user.role, user.orgId);

  if (decision.action === "redirect") {
    const locale = await getLocale();
    redirect(`/${locale}${decision.path}`);
  }
  if (decision.action === "use") {
    return { user, orgId: decision.orgId };
  }

  const org = await prisma.organization.create({
    data: {
      name: user.name ? `${user.name}'s organisation` : "My organisation",
      billingEmail: user.email ?? undefined,
    },
  });
  await prisma.user.update({
    where: { id: user.id },
    data: { orgId: org.id },
  });
  return { user: { ...user, orgId: org.id }, orgId: org.id };
}
