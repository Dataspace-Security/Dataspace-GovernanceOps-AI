import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  scope: z.string().trim().min(1).max(4000),
  interestedParties: z.string().trim().max(2000).optional().default(""),
  boundaries: z.string().trim().max(2000).optional().default(""),
  exclusions: z.string().trim().max(2000).optional().default(""),
  riskMethod: z.string().trim().max(2000).optional().default(""),
});

/** Create/update the org's ISMS scope (IsoProfile). Entitlement-gated. */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { scope, interestedParties, boundaries, exclusions, riskMethod } =
    parsed.data;
  const context = { interestedParties, boundaries, exclusions };

  await prisma.isoProfile.upsert({
    where: { orgId },
    update: { scope, context, riskMethod: riskMethod || null },
    create: { orgId, scope, context, riskMethod: riskMethod || null },
  });
  await writeAudit(user.id, "iso.profile.save", orgId, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
