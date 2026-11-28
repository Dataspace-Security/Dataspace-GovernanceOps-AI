import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { isoEvidenceRegisterCsv } from "@/lib/compliance/registers";
import { writeAudit } from "@/lib/audit";

/** ISO Annex A evidence register export (CSV) — streamed to avoid buffering. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { filename, csv } = await isoEvidenceRegisterCsv(orgId);
  await writeAudit(user.id, "iso.evidence.export", orgId, { orgId });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(csv));
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
