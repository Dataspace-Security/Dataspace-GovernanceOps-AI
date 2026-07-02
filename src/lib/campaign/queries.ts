import { prisma } from "@/lib/prisma";
import { recipientRollup, responseRate } from "./status";
import type { RecipientStatus } from "./status";
import { collectRenewals } from "./renewals";

/** Campaigns for an org with per-campaign recipient rollups (admin board). */
export async function getCampaignsBoard(orgId: string) {
  const campaigns = await prisma.campaign.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { recipients: { select: { status: true } } },
  });
  return campaigns.map((c) => {
    const rows = c.recipients.map((r) => ({
      status: r.status as RecipientStatus,
    }));
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      dueAt: c.dueAt ? c.dueAt.toISOString().slice(0, 10) : null,
      total: rows.length,
      rollup: recipientRollup(rows),
      responseRate: responseRate(rows),
    };
  });
}

/** Upcoming + overdue DPA and attestation renewals for the org (EN-9). */
export async function getRenewals(orgId: string) {
  const now = new Date();
  const [dpaVendors, atts] = await Promise.all([
    prisma.vendor.findMany({
      where: { orgId, dpa: { expiryDate: { not: null } } },
      select: { name: true, dpa: { select: { expiryDate: true } } },
    }),
    prisma.franchiseAttestation.findMany({
      where: { orgId, dueAt: { not: null } },
      select: { vendorId: true, dueAt: true },
    }),
  ]);

  const attVendors = await prisma.vendor.findMany({
    where: { id: { in: atts.map((a) => a.vendorId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(attVendors.map((v) => [v.id, v.name]));

  return collectRenewals(
    dpaVendors.map((v) => ({ label: v.name, date: v.dpa?.expiryDate ?? null })),
    atts.map((a) => ({
      label: nameById.get(a.vendorId) ?? "Franchise",
      date: a.dueAt,
    })),
    now,
  );
}
