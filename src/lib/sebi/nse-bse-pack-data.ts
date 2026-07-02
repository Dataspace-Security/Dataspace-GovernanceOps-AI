/**
 * Tenant-scoped loader for the NSE/BSE upload-pack builders (S43). Runs every
 * query once so the per-file routes and the ZIP route share one DB round-trip.
 * Server module (Prisma); the pure builders live in ./nse-bse-pack.
 */

import { prisma } from "@/lib/prisma";
import { findLatestSebiAssessment } from "./assessment";
import { bareStandardCode } from "./profile";
import type {
  ScopeAsset,
  ScopeVendor,
  AssessmentItemLite,
  ExceptionRow,
  ItemStatus,
  ScopeLocation,
} from "./nse-bse-pack";
import type { ExceptionSource, ExceptionCategory } from "./exceptions";

export type NseBsePackData = {
  scope: { assets: ScopeAsset[]; vendors: ScopeVendor[] };
  declaration: { items: AssessmentItemLite[]; hasAssessment: boolean };
  exception: { exceptions: ExceptionRow[] };
  tor: { findings: Record<string, ItemStatus>; hasAssessment: boolean };
};

export async function loadNseBsePackData(
  orgId: string,
): Promise<NseBsePackData> {
  const [assets, vendors, exceptions, latest] = await Promise.all([
    prisma.systemAsset.findMany({
      where: { orgId },
      orderBy: [{ criticality: "desc" }, { name: "asc" }],
      select: {
        name: true,
        owner: true,
        criticality: true,
        dataTypes: true,
        scopeLocationType: true,
        location: true,
        hostingType: true,
        notes: true,
      },
    }),
    prisma.sebiSupplyChainEntry.findMany({
      where: { orgId, kind: "vendor" },
      orderBy: { name: "asc" },
      select: { name: true, critical: true, notes: true },
    }),
    prisma.sebiException.findMany({
      where: { orgId },
      orderBy: [{ closed: "asc" }, { createdAt: "desc" }],
      select: {
        standardCode: true,
        title: true,
        description: true,
        source: true,
        category: true,
        riskRating: true,
        boardApproved: true,
        approvedTimeline: true,
        closed: true,
        notes: true,
      },
    }),
    findLatestSebiAssessment(orgId),
  ]);

  let items: AssessmentItemLite[] = [];
  if (latest) {
    const rows = await prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id },
      select: {
        status: true,
        applicable: true,
        control: { select: { code: true } },
      },
    });
    items = rows.map((r) => ({
      code: r.control.code,
      status: r.status as ItemStatus,
      applicable: r.applicable,
    }));
  }

  const findings: Record<string, ItemStatus> = {};
  for (const it of items) findings[bareStandardCode(it.code)] = it.status;

  return {
    scope: {
      assets: assets.map((a) => ({
        name: a.name,
        owner: a.owner,
        criticality: a.criticality as string,
        dataTypes: a.dataTypes,
        scopeLocationType:
          (a.scopeLocationType as ScopeLocation | null) ?? null,
        location: a.location,
        hostingType: a.hostingType,
        notes: a.notes,
      })),
      vendors: vendors.map((v) => ({
        name: v.name,
        critical: v.critical,
        notes: v.notes,
      })),
    },
    declaration: { items, hasAssessment: !!latest },
    exception: {
      exceptions: exceptions.map((e) => ({
        standardCode: e.standardCode,
        title: e.title,
        description: e.description,
        source: e.source as ExceptionSource,
        category: e.category as ExceptionCategory,
        riskRating: e.riskRating,
        boardApproved: e.boardApproved,
        approvedTimeline: e.approvedTimeline,
        closed: e.closed,
        notes: e.notes,
      })),
    },
    tor: { findings, hasAssessment: !!latest },
  };
}
