import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { CCI_PARAMETERS } from "@/lib/sebi/cci";

export const dynamic = "force-dynamic";

const MEASURE_IDS = new Set(CCI_PARAMETERS.map((p) => p.measureId));

const schema = z.object({
  measureId: z.string().refine((m) => MEASURE_IDS.has(m), "unknown-measure"),
  // measured value for the parameter, or null to clear it.
  measuredPercent: z.number().min(0).max(100000).nullable(),
});

/** Upsert (or clear) the org's measured value for one Annexure-K CCI parameter. */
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
  const { measureId, measuredPercent } = parsed.data;

  if (measuredPercent === null) {
    await prisma.sebiCciMeasurement.deleteMany({ where: { orgId, measureId } });
  } else {
    await prisma.sebiCciMeasurement.upsert({
      where: { orgId_measureId: { orgId, measureId } },
      update: { measuredPercent },
      create: { orgId, measureId, measuredPercent },
    });
  }

  await writeAudit(user.id, "sebi.cci_workbook.update", orgId, {
    orgId,
    measureId,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
