import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_27001_ANNEX_A, ISO_THEME } from "@/lib/iso/catalog";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

/** Statement of Applicability export (CSV) — the headline auditor deliverable. */
function csvCell(s: string): string {
  return `"${(s ?? "").replace(/"/g, '""')}"`;
}

/** Stream SOA rows as CSV using a ReadableStream to avoid buffering in memory. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await prisma.isoSoaEntry.findMany({ where: { orgId } });
  const byCode = new Map(rows.map((r) => [r.controlCode, r]));

  const header = [
    "Control",
    "Theme",
    "Title",
    "Applicable",
    "Status",
    "Justification",
  ];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function write(chunk: string) {
        controller.enqueue(encoder.encode(chunk));
      }
      write(header.map(csvCell).join(",") + "\r\n");
      for (const c of ISO_27001_ANNEX_A) {
        const e = byCode.get(c.code);
        write(
          [
            c.code,
            ISO_THEME[c.theme].label,
            c.title,
            e ? (e.applicable ? "Yes" : "No") : "Yes",
            e ? e.status : "planned",
            e?.justification ?? "",
          ]
            .map(csvCell)
            .join(",") + "\r\n",
        );
      }
      controller.close();
    },
  });

  await writeAudit(user.id, "iso.soa.export", orgId, { orgId });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="iso-27001-statement-of-applicability.csv"',
      "cache-control": "private, no-store",
    },
  });
}

