import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { suggestRiskTreatment } from "@/lib/iso/ai";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

const schema = z.object({
  title: z.string().trim().min(1).max(300),
  asset: z.string().trim().max(200).optional().nullable(),
  likelihood: z.coerce.number().int().min(1).max(5).default(3),
  impact: z.coerce.number().int().min(1).max(5).default(3),
});

/**
 * Suggest the Annex A controls that best treat a described risk (clause 6.1.3
 * risk treatment). AI when a key is configured; deterministic keyword mapping
 * otherwise. Returns codes + rationale — the user reviews before saving.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const { controlCodes, rationale, ai } = await suggestRiskTreatment({
    title: d.title,
    asset: d.asset ?? null,
    likelihood: d.likelihood,
    impact: d.impact,
  });

  await writeAudit(user.id, "iso.risk.ai_suggest", undefined, { orgId, ai });
  return NextResponse.json({ controlCodes, rationale, ai });
}
