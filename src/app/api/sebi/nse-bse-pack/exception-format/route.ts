import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { buildXlsx } from "@/lib/xlsx";
import { loadNseBsePackData } from "@/lib/sebi/nse-bse-pack-data";
import {
  buildExceptionFormatSheets,
  NSE_BSE_FILENAMES,
} from "@/lib/sebi/nse-bse-pack";

export const dynamic = "force-dynamic";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** NSE/BSE RE_EXCEPTION_FORMAT template, pre-filled from the Exceptions register. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const data = await loadNseBsePackData(orgId);
  const buf = buildXlsx(buildExceptionFormatSheets(data.exception));
  await writeAudit(user.id, "sebi.nse_bse.exception.export", orgId, {
    orgId,
    exceptions: data.exception.exceptions.length,
  });
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${NSE_BSE_FILENAMES.exception}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
