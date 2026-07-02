import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { canEditAssessment } from "@/lib/consultant-rbac";

export type EditAuth =
  | { user: Awaited<ReturnType<typeof requireUser>> }
  | { error: string; status: number };

/**
 * Resolve the signed-in user and assert they can edit an assessment belonging
 * to `assessmentOrgId`. Unlike requireOrg, never creates a stray org — so a
 * consultant (orgId null) acting on a client is handled correctly. Returns the
 * acting user (for audit attribution) or an error tuple.
 */
export async function authorizeAssessmentEdit(
  assessmentOrgId: string,
): Promise<EditAuth> {
  const user = await requireUser();
  let engagementOrgIds: string[] = [];
  if (user.role === "CONSULTANT") {
    engagementOrgIds = (
      await prisma.clientEngagement.findMany({
        where: { consultantUserId: user.id, status: "active" },
        select: { clientOrgId: true },
      })
    ).map((e) => e.clientOrgId);
  }
  if (
    !canEditAssessment(user.role, user.orgId, engagementOrgIds, assessmentOrgId)
  ) {
    return { error: "Forbidden", status: 403 };
  }
  return { user };
}
