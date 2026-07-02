import { prisma } from "@/lib/prisma";
import { dpaStatus, dpaNeedsAttention, type DpaState } from "./dpa";
import {
  franchiseTrustScore,
  franchiseBand,
  attestationFreshness,
  type FranchiseBand,
  type FranchiseTrustInputs,
} from "@/lib/franchise/trust-score";

export type SubProcessorRow = {
  id: string;
  name: string;
  purpose: string | null;
  location: string | null;
};

export type ProcessorRow = {
  id: string;
  name: string;
  riskRating: string;
  processesPII: boolean;
  dpa: {
    status: string;
    effectiveDate: string | null;
    expiryDate: string | null;
    documentUrl: string | null;
    flowDowns: string[];
  } | null;
  state: DpaState;
  subProcessors: SubProcessorRow[];
  // EN-6: franchise processors carry a Trust Score; non-franchise vendors null.
  isFranchise: boolean;
  trustScore: number | null;
  band: FranchiseBand | null;
  trustFactors: FranchiseTrustInputs | null;
};

export async function getProcessorsBoard(
  orgId: string,
): Promise<ProcessorRow[]> {
  const now = new Date();
  const vendors = await prisma.vendor.findMany({
    where: { orgId },
    orderBy: { name: "asc" },
    include: {
      dpa: true,
      subProcessors: { orderBy: { name: "asc" } },
    },
  });

  // EN-6: latest self-attestation per franchise (Vendor of type "franchise").
  const franchiseIds = vendors
    .filter((v) => v.type === "franchise")
    .map((v) => v.id);
  const latestAttestation = new Map<
    string,
    {
      status: string;
      submittedAt: Date | null;
      dueAt: Date | null;
      evidenceUrls: string[];
    }
  >();
  if (franchiseIds.length > 0) {
    const atts = await prisma.franchiseAttestation.findMany({
      where: { orgId, vendorId: { in: franchiseIds } },
      orderBy: { createdAt: "desc" },
      select: {
        vendorId: true,
        status: true,
        submittedAt: true,
        dueAt: true,
        evidenceUrls: true,
      },
    });
    for (const a of atts) {
      if (!latestAttestation.has(a.vendorId))
        latestAttestation.set(a.vendorId, {
          status: a.status,
          submittedAt: a.submittedAt,
          dueAt: a.dueAt,
          evidenceUrls: a.evidenceUrls,
        });
    }
  }

  return vendors.map((v) => {
    const state = dpaStatus(
      v.dpa?.status ?? "none",
      v.dpa?.expiryDate ?? null,
      now,
    );
    const isFranchise = v.type === "franchise";

    let trustScore: number | null = null;
    let band: FranchiseBand | null = null;
    let trustFactors: FranchiseTrustInputs | null = null;
    if (isFranchise) {
      const latest = latestAttestation.get(v.id) ?? null;
      trustFactors = {
        dpa: state,
        attestation: attestationFreshness(latest, now),
        evidenceCoverage: latest && latest.evidenceUrls.length > 0 ? 100 : 0,
        openIssues: latest && latest.status === "rejected" ? 1 : 0,
      };
      trustScore = franchiseTrustScore(trustFactors);
      band = franchiseBand(trustScore);
    }

    return {
      id: v.id,
      name: v.name,
      riskRating: v.riskRating,
      processesPII: v.processesPII,
      dpa: v.dpa
        ? {
            status: v.dpa.status,
            effectiveDate: v.dpa.effectiveDate
              ? v.dpa.effectiveDate.toISOString().slice(0, 10)
              : null,
            expiryDate: v.dpa.expiryDate
              ? v.dpa.expiryDate.toISOString().slice(0, 10)
              : null,
            documentUrl: v.dpa.documentUrl,
            flowDowns: v.dpa.flowDowns,
          }
        : null,
      state,
      subProcessors: v.subProcessors.map((s) => ({
        id: s.id,
        name: s.name,
        purpose: s.purpose,
        location: s.location,
      })),
      isFranchise,
      trustScore,
      band,
      trustFactors,
    };
  });
}

/** Count of processors whose DPA needs attention (missing/expired/expiring). */
export async function getDpaGapCount(orgId: string): Promise<number> {
  const now = new Date();
  const vendors = await prisma.vendor.findMany({
    where: { orgId, processesPII: true },
    include: { dpa: { select: { status: true, expiryDate: true } } },
  });
  return vendors.filter((v) =>
    dpaNeedsAttention(
      dpaStatus(v.dpa?.status ?? "none", v.dpa?.expiryDate ?? null, now),
    ),
  ).length;
}
