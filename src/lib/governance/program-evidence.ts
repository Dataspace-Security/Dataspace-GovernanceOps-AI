import { prisma } from "@/lib/prisma";
import {
  mapEvidenceToItems,
  type EvidenceDraft,
  type ControlItem,
} from "@/lib/connectors/registry";
import { getDataStoreCounts, type DataStoreCounts } from "./data-store-queries";
import {
  getPersonnelStats,
  getCurrentTraining,
  type PersonnelStats,
} from "./personnel-queries";

/**
 * Program evidence (Sprint 39, S39-5 / S39-9). The Data Store and Personnel
 * registers derive *stable* evidence facts — "inventory maintained", "training
 * published" — tagged to the relevant DPDP controls. Unlike connector evidence
 * these are reconciled (created when true, removed when no longer true), scoped
 * strictly to their own `source` so human-uploaded evidence is never touched.
 */

export const DATA_STORE_SOURCE = "data-store-register";
export const PERSONNEL_SOURCE = "personnel-register";

/** Pure: which evidence facts hold for the data-store register right now. */
export function dataStoreEvidenceDrafts(c: DataStoreCounts): EvidenceDraft[] {
  if (c.total === 0) return [];
  const drafts: EvidenceDraft[] = [
    {
      label: "Data store inventory maintained",
      categoryHint: "governance",
      note: "A register of systems holding personal data is kept up to date (DPDP §8).",
    },
  ];
  if (c.unencrypted === 0) {
    drafts.push({
      label: "Encryption at rest verified across data stores",
      categoryHint: "security",
      note: "Every catalogued data store records encryption at rest (DPDP §8(5)).",
    });
  }
  return drafts;
}

/** Pure: which evidence facts hold for the personnel register right now. */
export function personnelEvidenceDrafts(
  stats: PersonnelStats,
  hasTraining: boolean,
): EvidenceDraft[] {
  const drafts: EvidenceDraft[] = [];
  if (stats.total > 0) {
    drafts.push({
      label: "Personnel access register maintained",
      categoryHint: "governance",
      note: "Access to personal data is tracked per person (DPDP §8(5)).",
    });
  }
  if (hasTraining) {
    drafts.push({
      label: "Privacy training programme published",
      categoryHint: "training",
      note: "A privacy-training version is published for acknowledgement.",
    });
  }
  if (hasTraining && stats.active > 0 && stats.coverage === 100) {
    drafts.push({
      label: "All active personnel completed privacy training",
      categoryHint: "training",
      note: "100% training-acknowledgement coverage across active staff.",
    });
  }
  return drafts;
}

async function targetAssessments(orgId: string): Promise<string[]> {
  const active = await prisma.assessment.findMany({
    where: { orgId, status: "in_progress" },
    select: { id: true },
  });
  if (active.length > 0) return active.map((a) => a.id);
  const latest = await prisma.assessment.findFirst({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return latest ? [latest.id] : [];
}

/**
 * Reconcile the program-evidence for one `source` against the desired drafts:
 * create the facts that now hold, delete the source-tagged rows that no longer
 * apply. Best-effort — never throws into the caller (a mutation must not break).
 */
export async function emitProgramEvidence(
  orgId: string,
  source: string,
  drafts: EvidenceDraft[],
): Promise<void> {
  try {
    const assessmentIds = await targetAssessments(orgId);
    const desired = new Set(drafts.map((d) => d.label));

    for (const assessmentId of assessmentIds) {
      const items = await prisma.assessmentItem.findMany({
        where: { assessmentId, applicable: true },
        orderBy: { id: "asc" },
        select: { id: true, control: { select: { category: true } } },
      });
      if (items.length === 0) continue;
      const controlItems: ControlItem[] = items.map((i) => ({
        itemId: i.id,
        category: i.control.category,
      }));
      const itemIds = controlItems.map((c) => c.itemId);

      const existing = await prisma.evidence.findMany({
        where: { assessmentItemId: { in: itemIds }, source },
        select: { id: true, fileName: true },
      });
      const existingLabels = new Set(existing.map((e) => e.fileName ?? ""));

      // Remove facts that no longer hold.
      const staleIds = existing
        .filter((e) => !desired.has(e.fileName ?? ""))
        .map((e) => e.id);
      if (staleIds.length > 0) {
        await prisma.evidence.deleteMany({ where: { id: { in: staleIds } } });
      }

      // Add facts that now hold (map to a control by category).
      const mapped = mapEvidenceToItems(drafts, controlItems);
      for (const { itemId, draft } of mapped) {
        if (existingLabels.has(draft.label)) continue;
        await prisma.evidence.create({
          data: {
            assessmentItemId: itemId,
            kind: "link",
            url: `program://${source}`,
            fileName: draft.label,
            note: draft.note,
            status: "uploaded",
            source,
          },
        });
      }
    }
  } catch {
    // best-effort: evidence emission must never break the originating mutation
  }
}

/** Recompute + sync the data-store register's evidence. */
export async function syncDataStoreEvidence(orgId: string): Promise<void> {
  const counts = await getDataStoreCounts(orgId);
  await emitProgramEvidence(
    orgId,
    DATA_STORE_SOURCE,
    dataStoreEvidenceDrafts(counts),
  );
}

/** Recompute + sync the personnel register's evidence. */
export async function syncPersonnelEvidence(orgId: string): Promise<void> {
  const [stats, training] = await Promise.all([
    getPersonnelStats(orgId),
    getCurrentTraining(orgId),
  ]);
  await emitProgramEvidence(
    orgId,
    PERSONNEL_SOURCE,
    personnelEvidenceDrafts(stats, training !== null),
  );
}
