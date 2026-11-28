import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { buildXlsx } from "@/lib/xlsx";
import { loadNseBsePackData } from "@/lib/sebi/nse-bse-pack-data";
import {
  buildTorCyberAuditSheets,
  NSE_BSE_FILENAMES,
} from "@/lib/sebi/nse-bse-pack";

export const dynamic = "force-dynamic";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * NSE/BSE Type-9 (Mid-size RE) cyber-audit ToR template: the verbatim scaffold
 * (clause numbers + CSCRF standards + text) with a light self-assessment overlay.
 */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const data = await loadNseBsePackData(orgId);
  const buf = buildXlsx(buildTorCyberAuditSheets(data.tor));
  await writeAudit(user.id, "sebi.nse_bse.tor.export", orgId, {
    orgId,
    hasAssessment: data.tor.hasAssessment,
  });
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${NSE_BSE_FILENAMES.tor}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
