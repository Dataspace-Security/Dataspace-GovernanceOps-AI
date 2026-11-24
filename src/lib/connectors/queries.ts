import { prisma } from "@/lib/prisma";
import { getProvider } from "./registry";

export type ConnectorEvidenceItem = {
  evidenceId: string;
  label: string;
  provider: string;
  providerLabel: string;
  note: string | null;
  collectedAt: string; // YYYY-MM-DD
};

/**
 * List evidence collected by an org's connectors (source != "manual"), newest
 * first — for attaching to ISO Annex A controls. Tenant-scoped via the org's
 * own assessments (the only place connector Evidence rows hang).
 */
export async function listOrgConnectorEvidence(
  orgId: string,
  limit = 100,
): Promise<ConnectorEvidenceItem[]> {
  const rows = await prisma.evidence.findMany({
    where: {
      source: { not: "manual" },
      item: { assessment: { orgId } },
      // API-14: the attach-to-control picker offers real evidence only;
      // synthesised (simulated) connector rows are hidden so they can't be
      // attached to ISO controls and flow into an ISMS record.
      isSimulated: false,
    },
    orderBy: { uploadedAt: "desc" },
    take: limit,
    select: {
      id: true,
      fileName: true,
      note: true,
      source: true,
      uploadedAt: true,
    },
  });
  return rows.map((ev) => ({
    evidenceId: ev.id,
    label: ev.fileName ?? "Connector evidence",
    provider: ev.source,
    providerLabel: getProvider(ev.source)?.label ?? ev.source,
    note: ev.note,
    collectedAt: ev.uploadedAt.toISOString().slice(0, 10),
  }));
}

/**
 * Resolve one connector Evidence row IF it belongs to the org (used when
 * attaching to an ISO control). Returns null when not found or cross-tenant.
 */
export async function getOrgConnectorEvidence(
  orgId: string,
  evidenceId: string,
) {
  const ev = await prisma.evidence.findFirst({
    where: {
      id: evidenceId,
      source: { not: "manual" },
      item: { assessment: { orgId } },
      // API-14: a simulated row is not attachable evidence — resolving it
      // would let a synthesised connector row become an ISMS record.
      isSimulated: false,
    },
    select: {
      id: true,
      fileName: true,
      note: true,
      source: true,
      uploadedAt: true,
    },
  });
  return ev;
}
