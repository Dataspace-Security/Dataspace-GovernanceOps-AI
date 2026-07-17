import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Records a sensitive action in the audit log.
 * Logs failures but never throws — the primary action must not be blocked.
 */
export async function writeAudit(
  actorId: string | null,
  action: string,
  target?: string,
  meta?: Prisma.InputJsonValue,
) {
  try {
    await prisma.auditLog.create({
      data: { actorId, action, target, meta },
    });
  } catch (err) {
    console.error("[AUDIT_FAIL]", action, target, err);
  }
}
