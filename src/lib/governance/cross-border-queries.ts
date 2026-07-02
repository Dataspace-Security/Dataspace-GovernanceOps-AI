import { prisma } from "@/lib/prisma";
import {
  crossBorderReadiness,
  isRestricted,
  normalizeCountry,
  type CrossBorderReadiness,
  type CrossBorderStatus,
} from "./cross-border";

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
    createdAt: isoDay(t.createdAt),
  }));
}

export type CrossBorderSummary = {
  transfers: CrossBorderTransferRow[];
  restrictedCountries: RestrictedCountryRow[];
  readiness: CrossBorderReadiness;
};

export async function getCrossBorderSummary(
  orgId: string,
): Promise<CrossBorderSummary> {
  const [transfers, restrictedCountries] = await Promise.all([
    getCrossBorderTransfers(orgId),
    getRestrictedCountries(orgId),
  ]);
  const readiness = crossBorderReadiness(
    transfers.map((t) => ({
      destination: t.destination,
      basis: t.basis,
      status: t.status,
    })),
    restrictedCountries.map((c) => c.country),
  );
  return { transfers, restrictedCountries, readiness };
}
