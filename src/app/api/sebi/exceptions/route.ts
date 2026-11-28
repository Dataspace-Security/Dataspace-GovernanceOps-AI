import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { EXCEPTION_RISK_RATINGS } from "@/lib/sebi/exceptions";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().min(1).max(300),
  source: z.enum(["vapt", "cyber_audit", "other"]),
  category: z.enum([
    "absence_of_control",
    "control_with_exceptions",
    "inconsistently_implemented",
  ]),
  riskRating: z.enum(EXCEPTION_RISK_RATINGS).optional(),
  description: z.string().max(8000).optional(),
});

/** Log a CSCRF exception / open observation (tenant-scoped, entitlement-gated). */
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

  const exception = await prisma.sebiException.create({
    data: {
      orgId,
      title: d.title,
      source: d.source,
      category: d.category,
      riskRating: d.riskRating ?? "medium",
      description: d.description ?? null,
    },
    select: { id: true },
  });

  await writeAudit(user.id, "sebi.exception.create", exception.id, { orgId });
  return NextResponse.json({ ok: true, id: exception.id });
import { hasPlanFeature } from "@/lib/billing";
}
