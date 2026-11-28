import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  periodLabel: z.string().min(1).max(120),
  method: z.enum(["third_party", "self"]),
  reportingAuthority: z
    .enum(["stock_exchanges_depositories", "basl", "sebi"])
    .optional(),
});

/** Create a CCI filing cycle (tenant-scoped, entitlement-gated). */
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

  const filing = await prisma.sebiCciFiling.create({
    data: {
      orgId,
      periodLabel: d.periodLabel,
      method: d.method,
      reportingAuthority: d.reportingAuthority ?? "sebi",
    },
    select: { id: true },
  });

  await writeAudit(user.id, "sebi.ccifiling.create", filing.id, { orgId });
  return NextResponse.json({ ok: true, id: filing.id });
import { hasPlanFeature } from "@/lib/billing";
}
