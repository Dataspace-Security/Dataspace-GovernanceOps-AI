import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature } from "@/lib/billing";
import { hasRole } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

/** Re-send the campaign to non-responders (Admin, audited). Stamps lastRemindedAt. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!hasRole(user.role, "ADMIN"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await hasPlanFeature(orgId, "governance")))
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });

  const { id } = await params;
  const campaign = await prisma.campaign.findFirst({ where: { id, orgId } });
  if (!campaign)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const res = await prisma.campaignRecipient.updateMany({
    // Belt-and-suspenders: also constrain to the verified org via the relation.
    where: {
      campaignId: id,
      campaign: { orgId },
      status: { in: ["sent", "opened", "overdue"] },
    },
    data: { lastRemindedAt: new Date() },
  });
  await writeAudit(user.id, "campaign.remind", orgId);
  return NextResponse.json({ reminded: res.count });
}
