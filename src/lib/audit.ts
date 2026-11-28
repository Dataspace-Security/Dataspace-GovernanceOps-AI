import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Records a sensitive action in the audit log.
 * Logs failures but never throws — the primary action must not be blocked.
 *
 * Signature: writeAudit(actorId, action, target?, meta?, orgId?)
 *
 * DB-07: orgId is stored on every row for per-organisation trail queries.
 * When not passed explicitly, it is resolved from the actor user.
 */
export async function writeAudit(
  actorId: string | null,
  action: string,
  target?: string,
  meta?: Prisma.InputJsonValue,
  orgId?: string,
) {
  try {
    const resolvedOrgId =
      orgId ??
      (actorId
        ? (await prisma.user.findUnique({
            where: { id: actorId },
            select: { orgId: true },
          }))?.orgId
        : null);
    await prisma.auditLog.create({
      data: { actorId, orgId: resolvedOrgId, action, target, meta },
    });
  } catch (err) {
    console.error("[AUDIT_FAIL]", action, target, err);
  }
}
