import { prisma } from "@/lib/prisma";

/**
 * Audit findings — the one write path an external auditor has. Severities and
 * statuses are validated here (and in the API zod schema). Findings are authored
 * by the auditor and visible read-only to the org.
 */

export const FINDING_SEVERITIES = ["low", "medium", "high"] as const;
export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

export const FINDING_STATUSES = ["open", "acknowledged", "resolved"] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export type AuditFindingView = {
  id: string;
  framework: string;
  controlCode: string | null;
  severity: string;
  status: string;
  title: string;
  detail: string;
  authorName: string;
  authorId: string;
  mine: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Findings for an org + framework, newest first; `mine` flags the viewer's. */
export async function listFindings(
  orgId: string,
  framework: string,
  currentUserId?: string,
): Promise<AuditFindingView[]> {
  const rows = await prisma.auditFinding.findMany({
    where: { orgId, framework },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      framework: true,
      controlCode: true,
      severity: true,
      status: true,
      title: true,
      detail: true,
      authorId: true,
      createdAt: true,
      updatedAt: true,
      author: { select: { name: true, email: true } },
    },
  });
  return rows.map((f) => ({
    id: f.id,
    framework: f.framework,
    controlCode: f.controlCode,
    severity: f.severity,
    status: f.status,
    title: f.title,
    detail: f.detail,
    authorName: f.author.name ?? f.author.email,
    authorId: f.authorId,
    mine: !!currentUserId && f.authorId === currentUserId,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  }));
}

/** Count of open findings per org+framework (for the auditor hub rollup). */
export async function countOpenFindings(
  orgId: string,
  framework: string,
): Promise<number> {
  return prisma.auditFinding.count({
    where: { orgId, framework, status: "open" },
  });
}
