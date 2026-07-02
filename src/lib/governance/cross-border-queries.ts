import { prisma } from "@/lib/prisma";
import {
  crossBorderReadiness,
  isRestricted,
  normalizeCountry,
  type CrossBorderReadiness,
  type CrossBorderStatus,
  type CrossBorderApproval,
} from "./cross-border";
import { DEFAULT_INDIA_REGIONS } from "./data-store-risk";

export type IndiaRegionRow = { id: string; code: string; note: string | null };

/** The org's admin-added India regions (the built-in defaults are implicit). */
export async function getCustomIndiaRegions(
  orgId: string,
): Promise<IndiaRegionRow[]> {
  const rows = await prisma.indiaRegion.findMany({
    where: { orgId },
    orderBy: { code: "asc" },
  });
  return rows.map((r) => ({ id: r.id, code: r.code, note: r.note }));
}

/**
 * S47-2 — the EFFECTIVE India allow-list for §16 cross-border detection:
 * the built-in defaults plus the org's admin-editable additions (normalised,
 * de-duplicated). Defaults are always present so an empty custom list can never
 * make every store read as cross-border.
 */
export async function getIndiaRegions(orgId: string): Promise<string[]> {
  const custom = await prisma.indiaRegion.findMany({
    where: { orgId },
    select: { code: true },
  });
  const set = new Set<string>();
  for (const code of [...DEFAULT_INDIA_REGIONS, ...custom.map((c) => c.code)]) {
    const n = code.trim().toLowerCase();
    if (n) set.add(n);
  }
  return [...set];
}

export type RestrictedCountryRow = {
  id: string;
  country: string;
  note: string | null;
};

export type CrossBorderTransferRow = {
  id: string;
  destination: string;
  recipient: string | null;
  purpose: string | null;
  dataCategories: string[];
  basis: string | null;
  safeguards: string | null;
  status: CrossBorderStatus;
  /** Derived: destination is on the org's restricted list. */
  restricted: boolean;
  // S47-3: transfer-impact assessment + approval gate.
  approval: CrossBorderApproval;
  riskAssessment: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
};

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export async function getRestrictedCountries(
  orgId: string,
): Promise<RestrictedCountryRow[]> {
  const rows = await prisma.restrictedCountry.findMany({
    where: { orgId },
    orderBy: { country: "asc" },
  });
  return rows.map((c) => ({ id: c.id, country: c.country, note: c.note }));
}

export async function getCrossBorderTransfers(
  orgId: string,
): Promise<CrossBorderTransferRow[]> {
  const [transfers, restricted] = await Promise.all([
    prisma.crossBorderTransfer.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.restrictedCountry.findMany({
      where: { orgId },
      select: { country: true },
    }),
  ]);
  const set = new Set(restricted.map((r) => normalizeCountry(r.country)));
  return transfers.map((t) => ({
    id: t.id,
    destination: t.destination,
    recipient: t.recipient,
    purpose: t.purpose,
    dataCategories: t.dataCategories,
    basis: t.basis,
    safeguards: t.safeguards,
    status: t.status,
    restricted: isRestricted(t.destination, set),
    approval: t.approval,
    riskAssessment: t.riskAssessment,
    decidedAt: t.decidedAt ? isoDay(t.decidedAt) : null,
    decisionNote: t.decisionNote,
    createdAt: isoDay(t.createdAt),
  }));
}

export type CrossBorderSummary = {
  transfers: CrossBorderTransferRow[];
  restrictedCountries: RestrictedCountryRow[];
  readiness: CrossBorderReadiness;
  /** S47-2: built-in India regions (read-only) + the org's editable additions. */
  defaultIndiaRegions: string[];
  customIndiaRegions: IndiaRegionRow[];
};

export async function getCrossBorderSummary(
  orgId: string,
): Promise<CrossBorderSummary> {
  const [transfers, restrictedCountries, customIndiaRegions] =
    await Promise.all([
      getCrossBorderTransfers(orgId),
      getRestrictedCountries(orgId),
      getCustomIndiaRegions(orgId),
    ]);
  const readiness = crossBorderReadiness(
    transfers.map((t) => ({
      destination: t.destination,
      basis: t.basis,
      status: t.status,
      approval: t.approval,
    })),
    restrictedCountries.map((c) => c.country),
  );
  return {
    transfers,
    restrictedCountries,
    readiness,
    defaultIndiaRegions: [...DEFAULT_INDIA_REGIONS],
    customIndiaRegions,
  };
}
