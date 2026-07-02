import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getOrgBoardSummary } from "@/lib/compliance/board";
import { buildBoardPdf } from "@/lib/compliance/board-pdf";
import { writeAudit } from "@/lib/audit";

/** Executive Board Report PDF — graphical board-ready rollup. Enterprise-gated. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "monitoring"))) {
    return NextResponse.json(
      {
        error: "Board Portal requires an upgrade.",
        upgradeTo: upgradePlanFor("monitoring"),
      },
      { status: 403 },
    );
  }

  const b = await getOrgBoardSummary(orgId);
  const bytes = await buildBoardPdf(b);
  await writeAudit(user.id, "board.report.export", orgId);

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="board-report-${orgId}.pdf"`,
    },
  });
}
