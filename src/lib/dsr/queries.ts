import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { slaStatus, type SlaState } from "./sla";

/** Open (not closed) DSR statuses. */
export const OPEN_STATUSES = [
  "new",
  "acknowledged",
  "in_progress",
  "escalated",
] as const;

export type DsrListItem = {
  id: string;
  type: string;
  principalName: string;
  principalEmail: string;
  status: string;
  source: string;
  /** S46-1: email-OTP identity verification. null = not applicable (manual/system). */
  identityVerified: boolean | null;
  createdAt: string;
  slaDueAt: string;
  sla: SlaState;
};

export async function getDsrRequests(orgId: string): Promise<DsrListItem[]> {
  const now = new Date();
  const rows = await prisma.dsrRequest.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    principalName: r.principalName,
    principalEmail: r.principalEmail,
    status: r.status,
    source: r.source,
    identityVerified: r.identityVerified,
    createdAt: r.createdAt.toISOString().slice(0, 10),
    slaDueAt: r.slaDueAt.toISOString().slice(0, 10),
    sla: slaStatus(r.slaDueAt, now, r.closedAt),
  }));
}

export type DsrCounts = { open: number; overdue: number };

/** Open + overdue counts for Mission Control / Program Health integration. */
// Request-deduped (computed standalone in the portfolio AND inside getGovernanceHub).
export const getDsrCounts = cache(getDsrCountsImpl);

async function getDsrCountsImpl(orgId: string): Promise<DsrCounts> {
  const now = new Date();
  const [open, overdue] = await Promise.all([
    prisma.dsrRequest.count({
      where: { orgId, status: { in: [...OPEN_STATUSES] } },
    }),
    prisma.dsrRequest.count({
      where: {
        orgId,
        status: { in: [...OPEN_STATUSES] },
        slaDueAt: { lt: now },
      },
    }),
  ]);
  return { open, overdue };
}

export async function getDsrRequest(id: string, orgId: string) {
  const req = await prisma.dsrRequest.findUnique({
    where: { id },
    include: { events: { orderBy: { createdAt: "asc" } } },
  });
  if (!req || req.orgId !== orgId) return null;
  return req;
}
