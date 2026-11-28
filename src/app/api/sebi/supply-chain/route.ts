import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(200),
  kind: z.enum(["vendor", "software"]),
  critical: z.boolean().optional(),
});

/** Create a supply-chain entry (tenant-scoped, entitlement-gated). */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const d = parsed.data;

  const entry = await prisma.sebiSupplyChainEntry.create({
    data: {
      orgId,
      name: d.name,
      kind: d.kind,
      critical: d.critical ?? false,
    },
    select: { id: true },
  });

  await writeAudit(user.id, "sebi.supplychain.create", entry.id, { orgId });
  return NextResponse.json({ ok: true, id: entry.id });
import { hasPlanFeature } from "@/lib/billing";
}
