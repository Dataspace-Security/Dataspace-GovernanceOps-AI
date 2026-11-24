import { prisma } from "@/lib/prisma";
import { getPrimaryAssessmentId } from "@/lib/program/queries";
import type { ControlHealthStatus } from "@/lib/program/queries";

/**
 * Read-only auditor data layer. Thin wrappers over the existing assessment
 * engine, scoped to the framework's primary assessment for the org. No new
 * scoring — control health uses the same derivation as getControlHealth().
 */

export type AuditorControl = {
  controlId: string;
  code: string;
  title: string;
  status: ControlHealthStatus;
  statusLabel: string;
  reason: string;
  evidenceCount: number;
};

export type AuditorFrameworkView = {
  assessmentId: string | null;
  controls: AuditorControl[];
  gaps: AuditorControl[];
  counts: {
    total: number;
    healthy: number;
    warning: number;
    critical: number;
    evidence: number;
  };
};

const STATUS_LABEL: Record<ControlHealthStatus, string> = {
  healthy: "Implemented",
  warning: "Partial",
  critical: "Open gap",
};

/** Controls + gaps for one framework, derived from its primary assessment. */
export async function getAuditorFrameworkView(
  orgId: string,
  framework: string,
): Promise<AuditorFrameworkView> {
  const assessmentId = await getPrimaryAssessmentId(orgId, framework);
  const empty: AuditorFrameworkView = {
    assessmentId: null,
    controls: [],
    gaps: [],
    counts: { total: 0, healthy: 0, warning: 0, critical: 0, evidence: 0 },
  };
  if (!assessmentId) return empty;

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId, applicable: true },
    select: {
      status: true,
      universalControlId: true,
      control: { select: { code: true, title: true } },
      _count: { select: { evidence: true } },
    },
  });

  type Agg = {
    code: string;
    title: string;
    hasOpen: boolean;
    hasPartial: boolean;
    implementedNoEvidence: boolean;
    evidenceCount: number;
  };
  const byControl = new Map<string, Agg>();
  for (const i of items) {
    const a = byControl.get(i.universalControlId) ?? {
      code: i.control.code,
      title: i.control.title,
      hasOpen: false,
      hasPartial: false,
      implementedNoEvidence: false,
      evidenceCount: 0,
    };
    if (i.status === "not_implemented") a.hasOpen = true;
    if (i.status === "partial") a.hasPartial = true;
    if (i.status === "implemented" && i._count.evidence === 0)
      a.implementedNoEvidence = true;
    a.evidenceCount += i._count.evidence;
    byControl.set(i.universalControlId, a);
  }

  const controls: AuditorControl[] = [];
  for (const [controlId, a] of byControl) {
    let status: ControlHealthStatus = "healthy";
    let reason = "Implemented with evidence";
    if (a.hasOpen) {
      status = "critical";
      reason = "Control not implemented";
    } else if (a.hasPartial) {
      status = "warning";
      reason = "Partially implemented";
    } else if (a.implementedNoEvidence) {
      status = "warning";
      reason = "Implemented but missing evidence";
    }
    controls.push({
      controlId,
      code: a.code,
      title: a.title,
      status,
      statusLabel: STATUS_LABEL[status],
      reason,
      evidenceCount: a.evidenceCount,
    });
  }
  controls.sort((x, y) => x.code.localeCompare(y.code));

  const counts = {
    total: controls.length,
    healthy: controls.filter((c) => c.status === "healthy").length,
    warning: controls.filter((c) => c.status === "warning").length,
    critical: controls.filter((c) => c.status === "critical").length,
    evidence: controls.reduce((n, c) => n + c.evidenceCount, 0),
  };

  // Gaps = anything not healthy, worst-first.
  const order: Record<ControlHealthStatus, number> = {
    critical: 0,
    warning: 1,
    healthy: 2,
  };
  const gaps = controls
    .filter((c) => c.status !== "healthy")
    .sort((x, y) => order[x.status] - order[y.status]);

  return { assessmentId, controls, gaps, counts };
}

export type AuditorEvidence = {
  id: string;
  label: string;
  kind: string;
  status: string;
  control: string;
  uploadedAt: Date;
};

/** Read-only evidence list for the framework's primary assessment. */
export async function getAuditorEvidence(
  assessmentId: string,
): Promise<AuditorEvidence[]> {
  const rows = await prisma.evidence.findMany({
    // API-14: the auditor portal is a regulator-facing read — synthesised
    // (simulated) connector evidence is excluded so it can't be shown to an
    // external auditor as if it were collected.
    where: { item: { assessmentId }, isSimulated: false },
    orderBy: { uploadedAt: "desc" },
    take: 200,
    select: {
      id: true,
      fileName: true,
      url: true,
      kind: true,
      status: true,
      uploadedAt: true,
      item: { select: { control: { select: { title: true } } } },
    },
  });
  return rows.map((e) => ({
    id: e.id,
    label: e.fileName ?? e.url ?? "evidence",
    kind: e.kind,
    status: e.status,
    control: e.item.control.title,
    uploadedAt: e.uploadedAt,
  }));
}
