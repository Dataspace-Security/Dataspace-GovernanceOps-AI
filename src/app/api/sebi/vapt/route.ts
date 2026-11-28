import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { VAPT_SCOPE_TYPES } from "@/lib/sebi/vapt";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().min(1).max(200),
  auditorName: z.string().max(200).optional(),
  periodOfAudit: z.string().max(120).optional(),
  scopeTypes: z
    .array(z.enum(VAPT_SCOPE_TYPES))
    .max(VAPT_SCOPE_TYPES.length)
    .optional(),
});

/** Create a VAPT engagement (tenant-scoped, entitlement-gated). */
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

  const engagement = await prisma.sebiVaptEngagement.create({
    data: {
      orgId,
      title: d.title,
      auditorName: d.auditorName ?? null,
      periodOfAudit: d.periodOfAudit ?? null,
      scopeTypes: d.scopeTypes ?? [],
    },
    select: { id: true },
  });

  await writeAudit(user.id, "sebi.vapt.create", engagement.id, { orgId });
  return NextResponse.json({ ok: true, id: engagement.id });
import { hasPlanFeature } from "@/lib/billing";
}
