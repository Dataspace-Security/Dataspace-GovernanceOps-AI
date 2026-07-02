import { prisma } from "@/lib/prisma";
import {
  isCrossBorder,
  storeRiskScore,
  riskBand,
  retentionStatus,
  type RiskBand,
  type RetentionStatus,
} from "./data-store-risk";
import { getIndiaRegions } from "./cross-border-queries";

/**
 * Data Store read model (Sprint 39). Joins the stored row with the pure risk /
 * cross-border / retention logic so every surface (console, hub, audit pack)
 * shares one computed shape.
 */
export type DataStoreView = {
  id: string;
  name: string;
  type: string;
  region: string | null;
  environment: string;
  encryptionAtRest: boolean;
  retentionDays: number | null;
  source: string | null;
  categories: string[];
  sensitive: boolean;
  childrensData: boolean;
  crossBorder: boolean;
  risk: number;
  band: RiskBand;
  retention: RetentionStatus;
  ropaLinks: number;
  accessCount: number;
};

export async function getDataStores(orgId: string): Promise<DataStoreView[]> {
  const [stores, indiaRegions] = await Promise.all([
    prisma.dataStore.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      include: {
        categories: true,
        _count: { select: { ropaLinks: true, access: true } },
      },
    }),
    getIndiaRegions(orgId),
  ]);

  return stores.map((s) => {
    const sensitive = s.categories.some((c) => c.sensitive);
    const childrensData = s.categories.some((c) => c.childrensData);
    const crossBorder = isCrossBorder(s.region, indiaRegions);
    const risk = storeRiskScore({
      sensitive,
      childrensData,
      crossBorder,
      encryptionAtRest: s.encryptionAtRest,
      environment: s.environment,
    });
    return {
      id: s.id,
      name: s.name,
      type: s.type,
      region: s.region,
      environment: s.environment,
      encryptionAtRest: s.encryptionAtRest,
      retentionDays: s.retentionDays,
      source: s.source,
      categories: s.categories.map((c) => c.category),
      sensitive,
      childrensData,
      crossBorder,
      risk,
      band: riskBand(risk),
      retention: retentionStatus(s.retentionDays, s.oldestRecordAt),
      ropaLinks: s._count.ropaLinks,
      accessCount: s._count.access,
    };
  });
}

export type DataStoreDetail = {
  store: DataStoreView & {
    categoryRows: {
      id: string;
      category: string;
      sensitive: boolean;
      childrensData: boolean;
    }[];
    linkedRopaIds: string[];
    access: { id: string; personId: string; name: string; email: string }[];
  };
  ropaOptions: { id: string; label: string }[];
  personnelOptions: { id: string; name: string; email: string }[];
};

export async function getDataStoreDetail(
  orgId: string,
  id: string,
): Promise<DataStoreDetail | null> {
  const s = await prisma.dataStore.findFirst({
    where: { id, orgId },
    include: {
      categories: true,
      ropaLinks: { select: { ropaId: true } },
      access: {
        include: {
          personnel: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
  if (!s) return null;

  const sensitive = s.categories.some((c) => c.sensitive);
  const childrensData = s.categories.some((c) => c.childrensData);
  const crossBorder = isCrossBorder(s.region, await getIndiaRegions(s.orgId));
  const risk = storeRiskScore({
    sensitive,
    childrensData,
    crossBorder,
    encryptionAtRest: s.encryptionAtRest,
    environment: s.environment,
  });

  const ropas = await prisma.ropaEntry.findMany({
    where: { assessment: { orgId } },
    select: { id: true, department: true, purpose: true },
    orderBy: { department: "asc" },
  });
  const people = await prisma.personnel.findMany({
    where: { orgId, status: "active" },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return {
    store: {
      id: s.id,
      name: s.name,
      type: s.type,
      region: s.region,
      environment: s.environment,
      encryptionAtRest: s.encryptionAtRest,
      retentionDays: s.retentionDays,
      source: s.source,
      categories: s.categories.map((c) => c.category),
      sensitive,
      childrensData,
      crossBorder,
      risk,
      band: riskBand(risk),
      retention: retentionStatus(s.retentionDays, s.oldestRecordAt),
      ropaLinks: s.ropaLinks.length,
      accessCount: s.access.length,
      categoryRows: s.categories.map((c) => ({
        id: c.id,
        category: c.category,
        sensitive: c.sensitive,
        childrensData: c.childrensData,
      })),
      linkedRopaIds: s.ropaLinks.map((l) => l.ropaId),
      access: s.access.map((a) => ({
        id: a.id,
        personId: a.personnel.id,
        name: a.personnel.name,
        email: a.personnel.email,
      })),
    },
    ropaOptions: ropas.map((r) => ({
      id: r.id,
      label: `${r.department} — ${r.purpose.slice(0, 50)}`,
    })),
    personnelOptions: people,
  };
}

export type DataStoreCounts = {
  total: number;
  crossBorder: number;
  unencrypted: number;
  highRisk: number;
};

export async function getDataStoreCounts(
  orgId: string,
): Promise<DataStoreCounts> {
  const stores = await getDataStores(orgId);
  return {
    total: stores.length,
    crossBorder: stores.filter((s) => s.crossBorder).length,
    unencrypted: stores.filter((s) => !s.encryptionAtRest).length,
    highRisk: stores.filter((s) => s.band === "high" || s.band === "critical")
      .length,
  };
}
