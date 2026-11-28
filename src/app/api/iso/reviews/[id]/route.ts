import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const r = await prisma.isoManagementReview.findUnique({
    where: { id },
    select: { orgId: true },
  });
  if (!r || r.orgId !== orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoManagementReview.delete({ where: { id } });
  await writeAudit(user.id, "iso.review.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
