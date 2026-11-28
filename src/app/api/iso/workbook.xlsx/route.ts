import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { buildIsoWorkbook } from "@/lib/iso/workbook";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Multi-sheet ISMS workbook (.xlsx) — a Summary sheet plus one sheet per ISO
 * register. Entitlement-gated to iso_27001; org-scoped; audited.
 */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }

  const buf = await buildIsoWorkbook(orgId);
  await writeAudit(user.id, "iso.workbook.export", orgId, { orgId });

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition":
        'attachment; filename="iso-27001-isms-workbook.xlsx"',
      "cache-control": "no-store",
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
