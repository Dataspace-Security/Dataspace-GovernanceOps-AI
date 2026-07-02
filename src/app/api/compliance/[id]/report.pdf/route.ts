import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { buildReportModel } from "@/lib/compliance/report";
import {
  buildComplianceReportPdf,
  REPORT_KINDS,
  type ReportKind,
} from "@/lib/compliance/report-pdf";
import { writeAudit } from "@/lib/audit";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;
  const url = new URL(req.url);
  const kindParam = url.searchParams.get("kind") ?? "executive";
  const kind: ReportKind = (REPORT_KINDS as readonly string[]).includes(
    kindParam,
  )
    ? (kindParam as ReportKind)
    : "executive";

  const m = await buildReportModel(id, orgId);
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const bytes = await buildComplianceReportPdf(m, kind);
  await writeAudit(user.id, "compliance.report.pdf", id, { orgId, kind });
  const fileName = `compliance-${kind}-${m.company
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase()}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
      "cache-control": "private, no-store",
    },
  });
}
