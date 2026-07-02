import { prisma } from "@/lib/prisma";

/**
 * Sprint 23 — Audit Readiness scorecard. Per-framework rollup of how
 * audit-ready the org is, aggregated from existing assessment items, evidence
 * and policy approvals. No new model.
 */
export type FrameworkReadiness = {
  framework: string;
  name: string;
  controlsTested: number; // % implemented
  evidenceComplete: number; // % with evidence
  policiesApproved: number; // % of policy approvals approved (org-wide)
  auditReady: number; // average of the three
};

const pct = (num: number, den: number) =>
  den > 0 ? Math.round((num / den) * 100) : 0;

export async function getAuditReadiness(
  orgId: string,
): Promise<FrameworkReadiness[]> {
  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!latest) return [];

  const [items, frameworks, policyApprovals] = await Promise.all([
    prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id, applicable: true },
      select: {
        status: true,
        universalControlId: true,
        _count: { select: { evidence: true } },
        control: {
          select: {
            mappings: { select: { framework: { select: { key: true } } } },
          },
        },
      },
    }),
    prisma.framework.findMany({ select: { key: true, name: true } }),
    prisma.approvalRequest.groupBy({
      by: ["status"],
      where: { targetType: "policy", workflow: { orgId } },
      _count: { _all: true },
    }),
  ]);

  // Org-wide policy approval rate (same proxy applied per framework).
  const totalPolicies = policyApprovals.reduce((n, p) => n + p._count._all, 0);
  const approvedPolicies =
    policyApprovals.find((p) => p.status === "approved")?._count._all ?? 0;
  const policiesApproved = pct(approvedPolicies, totalPolicies);

  const nameByKey = new Map(frameworks.map((f) => [f.key, f.name]));

  // Collapse to control level per framework.
  type Agg = {
    implemented: Set<string>;
    evidence: Set<string>;
    all: Set<string>;
  };
  const byFw = new Map<string, Agg>();
  for (const i of items) {
    const keys = new Set(i.control.mappings.map((m) => m.framework.key));
    for (const key of keys) {
      const a =
        byFw.get(key) ??
        ({
          implemented: new Set(),
          evidence: new Set(),
          all: new Set(),
        } as Agg);
      a.all.add(i.universalControlId);
      if (i.status === "implemented") a.implemented.add(i.universalControlId);
      if (i._count.evidence > 0) a.evidence.add(i.universalControlId);
      byFw.set(key, a);
    }
  }

  const out: FrameworkReadiness[] = [];
  for (const [key, a] of byFw) {
    const controlsTested = pct(a.implemented.size, a.all.size);
    const evidenceComplete = pct(a.evidence.size, a.all.size);
    const auditReady = Math.round(
      (controlsTested + evidenceComplete + policiesApproved) / 3,
    );
    out.push({
      framework: key,
      name: nameByKey.get(key) ?? key.toUpperCase(),
      controlsTested,
      evidenceComplete,
      policiesApproved,
      auditReady,
    });
  }
  return out.sort((x, y) => y.auditReady - x.auditReady);
}
