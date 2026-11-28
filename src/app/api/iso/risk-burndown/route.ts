import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { snapshotFromRisks } from "@/lib/iso/risk-burndown";

export const dynamic = "force-dynamic";

/** Capture a point-in-time snapshot of the risk register's posture. */
export async function POST() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const rows = await prisma.isoRiskItem.findMany({
    where: { orgId },
    take: 200,
    select: {
      likelihood: true,
      impact: true,
      treatment: true,
      status: true,
      controlCodes: true,
      residualLikelihood: true,
      residualImpact: true,
      acceptedBy: true,
    },
  });
  const m = snapshotFromRisks(rows);
  await prisma.isoRiskSnapshot.create({ data: { orgId, ...m } });
  await writeAudit(user.id, "iso.risk_snapshot.capture", orgId, {
    orgId,
    openTotal: m.openTotal,
    elevated: m.high + m.critical,
  });
  return NextResponse.json({ ok: true, snapshot: m }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
