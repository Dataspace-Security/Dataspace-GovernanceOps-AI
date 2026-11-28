import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { buildXlsx } from "@/lib/xlsx";
import { loadNseBsePackData } from "@/lib/sebi/nse-bse-pack-data";
import {
  buildAuditorDeclarationSheets,
  NSE_BSE_FILENAMES,
} from "@/lib/sebi/nse-bse-pack";

export const dynamic = "force-dynamic";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** NSE/BSE AUDITOR_DECLARATION template, pre-filled from the SEBI assessment. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const data = await loadNseBsePackData(orgId);
  const buf = buildXlsx(buildAuditorDeclarationSheets(data.declaration));
  await writeAudit(user.id, "sebi.nse_bse.declaration.export", orgId, {
    orgId,
    hasAssessment: data.declaration.hasAssessment,
  });
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${NSE_BSE_FILENAMES.declaration}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
