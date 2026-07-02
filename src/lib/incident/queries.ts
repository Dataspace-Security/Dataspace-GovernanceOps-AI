import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { boardDeadline, clockStatus, type ClockState } from "./clock";

export const OPEN_STATUSES = [
  "open",
  "contained",
  "notified",
  "resolved",
] as const;

export type IncidentListItem = {
  id: string;
  title: string;
  type: string;
  severity: string;
  status: string;
  discoveredAt: string;
  deadline: string;
  clock: ClockState;
};

export async function getIncidents(orgId: string): Promise<IncidentListItem[]> {
  const now = new Date();
  const rows = await prisma.incident.findMany({
    where: { orgId },
    orderBy: { discoveredAt: "desc" },
  });
  return rows.map((r) => {
    const deadline = boardDeadline(r.discoveredAt);
    return {
      id: r.id,
      title: r.title,
      type: r.type,
      severity: r.severity,
      status: r.status,
      discoveredAt: r.discoveredAt.toISOString().slice(0, 10),
      deadline: deadline.toISOString().slice(0, 16).replace("T", " "),
      clock:
        r.status === "closed"
          ? "done"
          : clockStatus(deadline, now, r.boardNotifiedAt),
    };
  });
}

export type IncidentCounts = { open: number; overdue: number };

/** Open + breach-clock-overdue counts for program integration. */
// Request-deduped (computed standalone in the portfolio AND inside getGovernanceHub).
export const getIncidentCounts = cache(getIncidentCountsImpl);

async function getIncidentCountsImpl(orgId: string): Promise<IncidentCounts> {
  const now = new Date();
  const open = await prisma.incident.findMany({
    where: { orgId, status: { in: [...OPEN_STATUSES] } },
    select: { discoveredAt: true, boardNotifiedAt: true },
  });
  let overdue = 0;
  for (const i of open) {
    if (
      clockStatus(boardDeadline(i.discoveredAt), now, i.boardNotifiedAt) ===
      "overdue"
    )
      overdue++;
  }
  return { open: open.length, overdue };
}

export async function getIncident(id: string, orgId: string) {
  const inc = await prisma.incident.findUnique({
    where: { id },
    include: { events: { orderBy: { createdAt: "asc" } } },
  });
  if (!inc || inc.orgId !== orgId) return null;
  return inc;
}
