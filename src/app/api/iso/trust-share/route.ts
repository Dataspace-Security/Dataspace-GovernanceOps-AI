import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { hasRole } from "@/lib/utils";
import { writeAudit } from "@/lib/audit";

const schema = z.object({ enabled: z.boolean() });

/**
 * Enable/disable the org's public ISO 27001 Trust Center share. ADMIN-only,
 * gated to iso_27001, audited. The token is minted once and reused so the link
 * stays stable across enable/disable cycles.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { enabled } = parsed.data;

  const existing = await prisma.isoTrustShare.findUnique({ where: { orgId } });
  const token = existing?.token ?? randomUUID().replace(/-/g, "");
  const share = await prisma.isoTrustShare.upsert({
    where: { orgId },
    update: { enabled },
    create: { orgId, token, enabled },
  });

  await writeAudit(
    user.id,
    enabled ? "iso.trustshare.enable" : "iso.trustshare.disable",
    orgId,
    { orgId },
  );

  return NextResponse.json({
    ok: true,
    token: share.token,
    enabled: share.enabled,
  });
import { hasPlanFeature } from "@/lib/billing";
}
