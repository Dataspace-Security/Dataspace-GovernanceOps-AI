import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_SIM_STATUSES } from "@/lib/iso/audit-sim";
import { ISO_STAGE2_QUESTIONS } from "@/content/iso-stage2-questions";
import { writeAudit } from "@/lib/audit";

const QUESTION_IDS = new Set(ISO_STAGE2_QUESTIONS.map((q) => q.id));

const schema = z.object({
  questionId: z.string().min(1).max(64),
  status: z.enum(ISO_SIM_STATUSES),
  note: z.string().trim().max(2000).optional().nullable(),
});

/**
 * Record a mock Stage 2 audit response. One row per org+question (upsert).
 * Gated to iso_27001; org-scoped; audited. The questionId must exist in the
 * question bank — unknown ids are rejected.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !QUESTION_IDS.has(parsed.data.questionId)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { questionId, status, note } = parsed.data;

  await prisma.isoAuditSimResponse.upsert({
    where: { orgId_questionId: { orgId, questionId } },
    update: { status, note: note || null },
    create: { orgId, questionId, status, note: note || null },
  });
  await writeAudit(user.id, "iso.auditsim.respond", questionId, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
