import { prisma } from "@/lib/prisma";
import type { BreachNoticeKind, BreachNoticeStatus } from "./breach";

export type BreachNoticeRow = {
  id: string;
  kind: BreachNoticeKind;
  status: BreachNoticeStatus;
  subject: string;
  body: string;
  recipients: string | null;
  dispatchedAt: string | null;
  createdAt: string;
};

/** Breach notices for one incident (org-scoped), newest first. */
export async function getBreachNotices(
  orgId: string,
  incidentId: string,
): Promise<BreachNoticeRow[]> {
  const rows = await prisma.breachNotice.findMany({
    where: { orgId, incidentId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((n) => ({
    id: n.id,
    kind: n.kind,
    status: n.status,
    subject: n.subject,
    body: n.body,
    recipients: n.recipients,
    dispatchedAt: n.dispatchedAt
      ? n.dispatchedAt.toISOString().slice(0, 10)
      : null,
    createdAt: n.createdAt.toISOString().slice(0, 10),
  }));
}
