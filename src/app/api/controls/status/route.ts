import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/session";
import { authorizeAssessmentEdit } from "@/lib/compliance/edit-access";
import { recomputeAssessment } from "@/lib/compliance/engine";
import { reconcileTaskForItem } from "@/lib/compliance/task-automation";

const schema = z.object({
  assessmentId: z.string().min(1),
  controlId: z.string().min(1),
  status: z.enum(["implemented", "in_progress", "not_started"]),
});

// Control-level status → the item status each of the control's questions takes.
const TO_ITEM_STATUS = {
  implemented: "implemented",
  in_progress: "partial",
  not_started: "not_implemented",
} as const;

/**
 * Set a control's status from the Controls Center drawer. Any org member
 * (MEMBER+) may update control status.
 */
export async function PATCH(req: Request) {
  const user = await requireApiRole("MEMBER");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { assessmentId, controlId, status } = parsed.data;

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, orgId: true },
  });
  if (!assessment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const auth = await authorizeAssessmentEdit(assessment.orgId);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId, universalControlId: controlId, applicable: true },
    select: { id: true },
  });
  if (items.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.assessmentItem.updateMany({
    where: { assessmentId, universalControlId: controlId, applicable: true },
    data: { status: TO_ITEM_STATUS[status] },
  });

  // Keep each control's remediation task in step with the new status.
  for (const i of items) await reconcileTaskForItem(i.id, auth.user.id);

  const { score } = await recomputeAssessment(assessmentId);
  return NextResponse.json({ ok: true, overall: score.overall });
import { hasPlanFeature } from "@/lib/billing";
}
