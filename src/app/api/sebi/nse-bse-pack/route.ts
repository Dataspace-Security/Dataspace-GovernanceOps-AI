import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { buildXlsx, zip } from "@/lib/xlsx";
import { loadNseBsePackData } from "@/lib/sebi/nse-bse-pack-data";
import {
  buildScopeOfAuditSheets,
  buildTorCyberAuditSheets,
  buildExceptionFormatSheets,
  buildAuditorDeclarationSheets,
  NSE_BSE_FILENAMES,
} from "@/lib/sebi/nse-bse-pack";

export const dynamic = "force-dynamic";

/**
 * The full "NSE/BSE Upload Pack": all four pre-filled templates in one ZIP. Loads
 * the org's data once and bundles the workbooks with the dependency-free xlsx zip().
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
  const bundle = zip([
    {
      name: NSE_BSE_FILENAMES.scope,
      data: buildXlsx(buildScopeOfAuditSheets(data.scope)),
    },
    {
      name: NSE_BSE_FILENAMES.tor,
      data: buildXlsx(buildTorCyberAuditSheets(data.tor)),
    },
    {
      name: NSE_BSE_FILENAMES.exception,
      data: buildXlsx(buildExceptionFormatSheets(data.exception)),
    },
    {
      name: NSE_BSE_FILENAMES.declaration,
      data: buildXlsx(buildAuditorDeclarationSheets(data.declaration)),
    },
  ]);
  await writeAudit(user.id, "sebi.nse_bse.pack.export", orgId, {
    orgId,
    files: 4,
  });
  return new NextResponse(new Uint8Array(bundle), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="nse-bse-upload-pack.zip"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
