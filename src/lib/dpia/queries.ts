import { prisma } from "@/lib/prisma";
import { dpiaResidualRisk, riskBand, riskScore, type RiskBand } from "./risk";

export type DpiaListItem = {
  id: string;
  title: string;
  status: string;
  owner: string | null;
  residualBand: RiskBand;
  openRisks: number;
  updatedAt: string;
};

export async function getDpias(orgId: string): Promise<DpiaListItem[]> {
  const rows = await prisma.dpia.findMany({
    where: { orgId },
    orderBy: { updatedAt: "desc" },
    include: { risks: true },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    owner: r.owner,
    residualBand: dpiaResidualRisk(r.risks),
    openRisks: r.risks.filter((x) => !x.mitigated).length,
    updatedAt: r.updatedAt.toISOString().slice(0, 10),
  }));
}

export async function getDpia(id: string, orgId: string) {
  const dpia = await prisma.dpia.findUnique({
    where: { id },
    include: {
      risks: { orderBy: { id: "asc" } },
      events: { orderBy: { createdAt: "asc" } },
      links: { orderBy: { id: "asc" } },
    },
  });
  if (!dpia || dpia.orgId !== orgId) return null;
  return dpia;
}

export type DpiaCounts = { inReview: number; highResidual: number };

/**
 * Program/hub signal: DPIAs awaiting sign-off + approved DPIAs still carrying
 * high/severe residual risk (the ones a regulator would flag).
 */
export async function getDpiaCounts(orgId: string): Promise<DpiaCounts> {
  const rows = await prisma.dpia.findMany({
    where: { orgId },
    select: { status: true, risks: true },
  });
  let inReview = 0;
  let highResidual = 0;
  for (const r of rows) {
    if (r.status === "in_review") inReview++;
    const band = dpiaResidualRisk(r.risks);
    if (
      (r.status === "approved" || r.status === "in_review") &&
      (band === "high" || band === "severe")
    ) {
      highResidual++;
    }
  }
  return { inReview, highResidual };
}

export type DpiaPackSection = {
  total: number;
  approved: number;
  inReview: number;
  highResidual: number;
};

/** Audit-pack rollup: DPIA totals + the regulator-relevant counts. */
export async function getDpiaPackSection(
  orgId: string,
): Promise<DpiaPackSection> {
  const rows = await prisma.dpia.findMany({
    where: { orgId },
    select: { status: true, risks: true },
  });
  let approved = 0;
  let inReview = 0;
  let highResidual = 0;
  for (const r of rows) {
    if (r.status === "approved") approved++;
    if (r.status === "in_review") inReview++;
    const band = dpiaResidualRisk(r.risks);
    if (
      (r.status === "approved" || r.status === "in_review") &&
      (band === "high" || band === "severe")
    ) {
      highResidual++;
    }
  }
  return { total: rows.length, approved, inReview, highResidual };
}

export type LinkOption = { id: string; label: string };

/** Systems + RoPA entries an org can link a DPIA to (for the picker). */
export async function getDpiaLinkOptions(orgId: string): Promise<{
  systems: LinkOption[];
  ropa: LinkOption[];
}> {
  const [systems, ropa] = await Promise.all([
    prisma.systemAsset.findMany({
      where: { orgId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.ropaEntry.findMany({
      where: { assessment: { orgId } },
      select: { id: true, department: true, purpose: true },
      orderBy: { department: "asc" },
    }),
  ]);
  return {
    systems: systems.map((s) => ({ id: s.id, label: s.name })),
    ropa: ropa.map((r) => ({
      id: r.id,
      label: `${r.department} — ${r.purpose.slice(0, 40)}`,
    })),
  };
}

/** Helper re-export so callers don't reach into ./risk directly. */
export { riskScore, riskBand };
