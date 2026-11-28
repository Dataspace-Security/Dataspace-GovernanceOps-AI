import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["open", "in_progress", "done"]),
});

/** Toggle a management-review action/decision status. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  // Confirm the item belongs to a review in this org before updating.
  const item = await prisma.isoReviewItem.findUnique({
    where: { id },
    select: { review: { select: { orgId: true } } },
  });
  if (!item || item.review.orgId !== orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoReviewItem.update({
    where: { id },
    data: { status: parsed.data.status },
  });
  await writeAudit(user.id, "iso.review.item.update", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
