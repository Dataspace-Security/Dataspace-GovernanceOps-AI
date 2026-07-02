import { prisma } from "@/lib/prisma";
import { getProcessorsBoard } from "@/lib/processor/queries";
import { regionRollup } from "./region-rollup";

/**
 * Store-scoped reads (EN-10). Every function takes the resolved scope ids and
 * filters strictly on them so a Store Manager only ever sees their own store.
 */

/** Region Compliance Heat Map rollup for the org (EN-7). */
export async function getRegionHeat(orgId: string) {
  const [stores, board, dsrs] = await Promise.all([
    prisma.storeLocation.findMany({
      where: { orgId },
      select: { id: true, region: true, kind: true, vendorId: true },
    }),
    getProcessorsBoard(orgId),
    prisma.dsrRequest.findMany({
      where: {
        orgId,
        status: { notIn: ["resolved", "rejected"] },
        originStoreLocationId: { not: null },
      },
      select: { originStoreLocationId: true },
    }),
  ]);

  const trustByVendor = new Map<string, number>();
  for (const p of board)
    if (p.isFranchise && p.trustScore != null)
      trustByVendor.set(p.id, p.trustScore);

  const regionByStore = new Map(
    stores.map((s) => [s.id, s.region?.trim() || "Unassigned"]),
  );
  const openDsrByRegion = new Map<string, number>();
  for (const d of dsrs) {
    const region = regionByStore.get(d.originStoreLocationId!) ?? "Unassigned";
    openDsrByRegion.set(region, (openDsrByRegion.get(region) ?? 0) + 1);
  }

  return regionRollup(
    stores.map((s) => ({
      region: s.region,
      kind: s.kind,
      vendorId: s.vendorId,
    })),
    trustByVendor,
    openDsrByRegion,
  );
}

export type StoreWorkspace = {
  id: string;
  code: string;
  name: string;
  region: string | null;
  kind: string;
  vendorId: string | null;
  counts: { dsrOpen: number; evidence: number; attestations: number };
};

export async function getStoreWorkspace(
  orgId: string,
  storeLocationId: string,
  userId: string,
): Promise<StoreWorkspace | null> {
  const store = await prisma.storeLocation.findFirst({
    where: { id: storeLocationId, orgId },
  });
  if (!store) return null;

  const [dsrOpen, evidence, attestations] = await Promise.all([
    prisma.dsrRequest.count({
      where: {
        orgId,
        originStoreLocationId: storeLocationId,
        status: { notIn: ["resolved", "rejected"] },
      },
    }),
    prisma.evidence.count({
      where: { uploadedBy: userId, item: { assessment: { orgId } } },
    }),
    store.vendorId
      ? prisma.franchiseAttestation.count({
          where: { orgId, vendorId: store.vendorId },
        })
      : Promise.resolve(0),
  ]);

  return {
    id: store.id,
    code: store.code,
    name: store.name,
    region: store.region,
    kind: store.kind,
    vendorId: store.vendorId,
    counts: { dsrOpen, evidence, attestations },
  };
}

export async function getStoreDsrs(orgId: string, storeLocationId: string) {
  const rows = await prisma.dsrRequest.findMany({
    where: { orgId, originStoreLocationId: storeLocationId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      type: true,
      principalName: true,
      status: true,
      slaDueAt: true,
      createdAt: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    principalName: r.principalName,
    status: r.status,
    slaDueAt: r.slaDueAt.toISOString().slice(0, 10),
    createdAt: r.createdAt.toISOString().slice(0, 10),
  }));
}

export async function getStoreEvidence(orgId: string, userId: string) {
  const rows = await prisma.evidence.findMany({
    // Org-scoped via the assessment chain so a manager moved between orgs can
    // never see a previous org's evidence (EN-10 isolation).
    where: { uploadedBy: userId, item: { assessment: { orgId } } },
    orderBy: { uploadedAt: "desc" },
    take: 100,
    select: {
      id: true,
      kind: true,
      fileName: true,
      url: true,
      status: true,
      uploadedAt: true,
    },
  });
  return rows.map((e) => ({
    id: e.id,
    kind: e.kind,
    label: e.fileName ?? e.url ?? "Evidence",
    status: e.status,
    uploadedAt: e.uploadedAt.toISOString().slice(0, 10),
  }));
}

export async function getStoreAttestations(
  orgId: string,
  vendorId: string | null,
) {
  if (!vendorId) return [];
  const rows = await prisma.franchiseAttestation.findMany({
    where: { orgId, vendorId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      dueAt: true,
      createdAt: true,
    },
  });
  return rows.map((a) => ({
    id: a.id,
    status: a.status,
    submittedAt: a.submittedAt
      ? a.submittedAt.toISOString().slice(0, 10)
      : null,
    dueAt: a.dueAt ? a.dueAt.toISOString().slice(0, 10) : null,
    createdAt: a.createdAt.toISOString().slice(0, 10),
  }));
}
