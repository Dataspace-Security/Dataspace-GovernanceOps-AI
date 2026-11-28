import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { FINDING_STATUSES } from "@/lib/auditor/findings-types";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  status: z.enum(FINDING_STATUSES),
});

/**
 * Org-side response to an EXTERNAL (certification/auditor) finding: acknowledge
 * or resolve it as part of clause-10 corrective action. Tenant-scoped to the
 * org's own iso_27001 findings — auditors edit their findings via the auditor
 * route; this is the data controller acting on them.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const finding = await prisma.auditFinding.findUnique({
    where: { id },
    select: { orgId: true, framework: true },
  });
  if (
    !finding ||
    finding.orgId !== orgId ||
    finding.framework !== "iso_27001"
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  await prisma.auditFinding.update({
    where: { id },
    data: { status: parsed.data.status },
  });
  await writeAudit(user.id, "iso.external_finding.respond", id, {
    orgId,
    status: parsed.data.status,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
