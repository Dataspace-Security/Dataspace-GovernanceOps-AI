import { NextResponse } from "next/server";
import JSZip from "jszip";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getAuditPack, buildAuditPackPdf } from "@/lib/compliance/audit-pack";
import { parsePackParams } from "@/lib/compliance/audit-pack-params";
import { allRegisterCsvs } from "@/lib/compliance/registers";
import { writeAudit } from "@/lib/audit";

/**
 * DPDP Audit Pack (ZIP) — the regulator-ready PDF plus the four governance
 * register CSVs (DPR, incident, consent, processor) in one download.
 * Governance-gated and audited. Respects the same ?framework/?from/?to scoping.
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
  const [pack, registers] = await Promise.all([
    getAuditPack(orgId, opts),
    allRegisterCsvs(orgId),
  ]);
  const pdf = await buildAuditPackPdf(pack);

  const zip = new JSZip();
  zip.file("dpdp-audit-pack.pdf", pdf);
  const registersDir = zip.folder("registers");
  for (const r of registers) registersDir?.file(r.filename, r.csv);
  const bytes = await zip.generateAsync({ type: "uint8array" });

  await writeAudit(user.id, "audit-pack.export-zip", orgId);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="dpdp-audit-pack-${orgId}.zip"`,
    },
  });
}
