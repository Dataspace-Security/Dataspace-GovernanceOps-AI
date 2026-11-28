import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { buildRtpRows, rtpSummary } from "@/lib/iso/rtp";
import { buildRtpPdf } from "@/lib/iso/rtp-pdf";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** ISO/IEC 27001 clause 6.1.3 Risk Treatment Plan (PDF). Entitlement-gated. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }

  const [org, profile, risks] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.isoProfile.findUnique({
      where: { orgId },
      select: { scope: true },
    }),
    prisma.isoRiskItem.findMany({
      where: { orgId },
      take: 200,
      select: {
        title: true,
        asset: true,
        likelihood: true,
        impact: true,
        treatment: true,
        controlCodes: true,
        ownerRole: true,
        status: true,
        residualLikelihood: true,
        residualImpact: true,
        acceptedBy: true,
        acceptedAt: true,
      },
    }),
  ]);

  const pdf = await buildRtpPdf({
    org: org?.name ?? "Organisation",
    generatedAt: new Date().toISOString(),
    scope: profile?.scope ?? null,
    summary: rtpSummary(risks),
    rows: buildRtpRows(risks),
  });

  await writeAudit(user.id, "iso.rtp.export", orgId, { orgId });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="iso-27001-risk-treatment-plan.pdf"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
