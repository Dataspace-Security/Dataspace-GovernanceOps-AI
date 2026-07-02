import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature } from "@/lib/billing";
import { hasRole } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

const cell = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

/** CSV of campaign recipient statuses (Admin, audited). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!hasRole(user.role, "ADMIN"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await hasPlanFeature(orgId, "governance")))
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });

  const { id } = await params;
  const campaign = await prisma.campaign.findFirst({
    where: { id, orgId },
    include: { recipients: true },
  });
  if (!campaign)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const vendors = await prisma.vendor.findMany({
    where: { id: { in: campaign.recipients.map((r) => r.vendorId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(vendors.map((v) => [v.id, v.name]));

  const header = [
    "Franchise",
    "Status",
    "Opened",
    "Submitted",
    "Last reminded",
  ];
  const lines = [header.map(cell).join(",")];
  for (const r of campaign.recipients) {
    lines.push(
      [
        nameById.get(r.vendorId) ?? r.vendorId,
        r.status,
        day(r.openedAt),
        day(r.submittedAt),
        day(r.lastRemindedAt),
      ]
        .map(cell)
        .join(","),
    );
  }

  await writeAudit(user.id, "campaign.export", orgId);
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="campaign-${id}.csv"`,
    },
  });
}
