import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authorizeAssessmentEdit } from "@/lib/compliance/edit-access";
import { recomputeAssessment } from "@/lib/compliance/engine";
import { reconcileTaskForItem } from "@/lib/compliance/task-automation";

const schema = z.object({
  itemId: z.string().min(1),
  status: z
    .enum(["implemented", "partial", "not_implemented", "na"])
    .optional(),
  applicable: z.boolean().optional(),
  notes: z.string().max(4000).optional(),
  owner: z.string().max(200).optional(),
  targetDate: z.string().datetime().optional(),
});

/** Update a checklist item and recompute the assessment's scores. */
export async function PATCH(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { itemId, status, applicable, notes, owner, targetDate } = parsed.data;

  const item = await prisma.assessmentItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      assessmentId: true,
      assessment: { select: { orgId: true } },
    },
  });
  if (!item) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Org member, engaged consultant, or Super Admin may edit (S42).
  const auth = await authorizeAssessmentEdit(item.assessment.orgId);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  await prisma.assessmentItem.update({
    where: { id: itemId },
    data: {
      // Recording a status is what makes an item "answered" — including an
      // explicit "not implemented", which the default status cannot express.
      ...(status !== undefined ? { status, answeredAt: new Date() } : {}),
      ...(applicable !== undefined ? { applicable } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(targetDate !== undefined ? { targetDate: new Date(targetDate) } : {}),
    },
  });

  // Auto-progress/close the linked remediation task to match the control.
  if (status !== undefined) {
    await reconcileTaskForItem(itemId, user.id);
  }

  const { score, blockedCount } = await recomputeAssessment(item.assessmentId);
  return NextResponse.json({
    overall: score.overall,
    readinessScore: score.readinessScore,
    maturityLevel: score.maturityLevel,
    perFramework: score.perFramework,
    blockedCount,
  });
}
