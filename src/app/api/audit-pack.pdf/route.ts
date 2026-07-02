import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getAuditPack, buildAuditPackPdf } from "@/lib/compliance/audit-pack";
import { parsePackParams } from "@/lib/compliance/audit-pack-params";
import { writeAudit } from "@/lib/audit";

/**
 * DPDP Audit Pack — one regulator-ready PDF bundling the org's whole posture:
 * Trust Score, framework + audit readiness, control summary, evidence,
 * data-principal requests, breach register, consent posture, processor DPAs and
 * a recent audited-activity trail. Governance-gated and itself audited.
 *
 * Scoping query params (S34): ?framework=dpdp, ?from=YYYY-MM-DD, ?to=YYYY-MM-DD.
 */
export async function GET(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "governance"))) {
    return NextResponse.json(
      {
        error: "Audit Pack requires an upgrade.",
        upgradeTo: upgradePlanFor("governance"),
      },
      { status: 403 },
    );
  }

  const opts = parsePackParams(new URL(req.url).searchParams);
  const pack = await getAuditPack(orgId, opts);
  const bytes = await buildAuditPackPdf(pack);

  await writeAudit(user.id, "audit-pack.export", orgId);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="dpdp-audit-pack-${orgId}.pdf"`,
    },
  });
}
