import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/** Records a sensitive action in the audit log. Never throws. */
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
  } catch {
    // Auditing must never break the primary action.
  }
}
