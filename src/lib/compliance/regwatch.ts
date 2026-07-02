import { prisma } from "@/lib/prisma";
import {
  summarizeImpact,
  isHidden,
  type RegImpact,
  type RegUpdate,
  type AckState,
} from "@/lib/regwatch";

export type RegUpdateView = {
  id: string;
  title: string;
  summary: string;
  source: string;
  status: string;
  frameworkKey: string;
  frameworkName: string;
  publishedAt: string;
  impactedControls: { code: string; title: string; inOrgScope: boolean }[];
  ackState: AckState | null;
  snoozedUntil: string | null;
};

export type RegWatchResult = {
  impact: RegImpact;
  /** Updates the org should act on (not dismissed, not actively snoozed). */
  updates: RegUpdateView[];
  /** Dismissed or actively-snoozed updates, for a "manage hidden" disclosure. */
  hidden: RegUpdateView[];
  latestAssessmentId: string | null;
  frameworksInScope: string[];
};

/**
 * Compute the org's regulatory exposure: which updates touch its in-scope
 * frameworks, how many of its assessed controls are impacted, and whether a
 * re-assessment is due (an update landed after its latest assessment). Per-org
 * acknowledgement state is applied — dismissed and actively-snoozed updates are
 * partitioned into `hidden` and excluded from the impact tally.
 */
export async function getRegWatchForOrg(
  orgId: string,
): Promise<RegWatchResult> {
  const now = new Date();

  const assessments = await prisma.assessment.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { id: true, frameworkIds: true, createdAt: true },
  });

  const frameworksInScope = [
    ...new Set(assessments.flatMap((a) => a.frameworkIds)),
  ];
  const latest = assessments[0] ?? null;
  const lastAssessedAt = latest?.createdAt ?? null;

  // Controls the org has actually assessed (distinct).
  const items = await prisma.assessmentItem.findMany({
    where: { assessment: { orgId } },
    select: { universalControlId: true },
    distinct: ["universalControlId"],
  });
  const orgControlIds = items.map((i) => i.universalControlId);
  const orgControlSet = new Set(orgControlIds);

  // Updates for the org's in-scope frameworks (or all, if none assessed yet).
  const rows = await prisma.regulatoryUpdate.findMany({
    where: {
      // Drafts are internal — only published updates reach orgs.
      status: { not: "draft" },
      ...(frameworksInScope.length
        ? { framework: { key: { in: frameworksInScope } } }
        : {}),
    },
    orderBy: { publishedAt: "desc" },
    include: {
      framework: { select: { key: true, name: true } },
      impactedControls: { select: { id: true, code: true, title: true } },
    },
  });

  // Per-org ack state, keyed by updateId.
  const acks = await prisma.regulatoryUpdateAck.findMany({
    where: { orgId, updateId: { in: rows.map((r) => r.id) } },
    select: { updateId: true, ackState: true, snoozedUntil: true },
  });
  const ackByUpdate = new Map(acks.map((a) => [a.updateId, a]));

  const toView = (u: (typeof rows)[number]): RegUpdateView => {
    const ack = ackByUpdate.get(u.id);
    return {
      id: u.id,
      title: u.title,
      summary: u.summary,
      source: u.source,
      status: u.status,
      frameworkKey: u.framework.key,
      frameworkName: u.framework.name,
      publishedAt: u.publishedAt.toISOString().slice(0, 10),
      impactedControls: u.impactedControls.map((c) => ({
        code: c.code,
        title: c.title,
        inOrgScope: orgControlSet.has(c.id),
      })),
      ackState: (ack?.ackState as AckState) ?? null,
      snoozedUntil: ack?.snoozedUntil
        ? ack.snoozedUntil.toISOString().slice(0, 10)
        : null,
    };
  };

  // Partition visible vs hidden by ack state.
  const visibleRows = rows.filter(
    (u) => !isHidden(ackByUpdate.get(u.id) ?? null, now),
  );
  const hiddenRows = rows.filter((u) =>
    isHidden(ackByUpdate.get(u.id) ?? null, now),
  );

  // Impact is computed over visible updates only (hidden = handled by the org).
  const engineUpdates: RegUpdate[] = visibleRows.map((u) => ({
    id: u.id,
    frameworkKey: u.framework.key,
    publishedAt: u.publishedAt,
    impactedControlIds: u.impactedControls.map((c) => c.id),
  }));

  const impact = summarizeImpact(
    engineUpdates,
    frameworksInScope,
    orgControlIds,
    lastAssessedAt,
  );

  return {
    impact,
    updates: visibleRows.map(toView),
    hidden: hiddenRows.map(toView),
    latestAssessmentId: latest?.id ?? null,
    frameworksInScope,
  };
}

/** Lightweight count for the dashboard alert (impacted controls since last assessment). */
export async function getRegWatchAlert(
  orgId: string,
): Promise<{ impactedControlCount: number; newSinceLastAssessment: number }> {
  const { impact } = await getRegWatchForOrg(orgId);
  return {
    impactedControlCount: impact.impactedControlCount,
    newSinceLastAssessment: impact.newSinceLastAssessment,
  };
}
