import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { draftSoaJustification } from "@/lib/iso/ai";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

const schema = z.object({
  controlCode: z.string().trim().min(1),
  applicable: z.boolean(),
});

const BY_CODE = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c]));

/**
 * Draft a Statement-of-Applicability justification for one Annex A control,
 * grounded in the org's ISMS scope. AI when a key is configured; deterministic
 * fallback otherwise. Returns the text — the user reviews/edits before saving.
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
  const control = BY_CODE.get(parsed.data.controlCode);
  if (!control) {
    return NextResponse.json({ error: "Unknown control" }, { status: 404 });
  }
  const profile = await prisma.isoProfile.findUnique({
    where: { orgId },
    select: { scope: true },
  });

  const { text, ai } = await draftSoaJustification({
    code: control.code,
    title: control.title,
    intent: control.intent,
    evidence: control.evidence,
    applicable: parsed.data.applicable,
    scope: profile?.scope ?? "",
  });

  await writeAudit(user.id, "iso.soa.ai_draft", control.code, { orgId, ai });
  return NextResponse.json({ text, ai });
}
