import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { getActionPlan } from "@/lib/compliance/queries";
import { writeAudit } from "@/lib/audit";
import type { Priority } from "@prisma/client";

const schema = z.object({
  controlIds: z.array(z.string().min(1)).min(1),
});

/**
 * Accept action-plan entries → spawn a RemediationTask per control (linked to
 * the control's first open item). Idempotent: controls that already have a task
 * are skipped.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id: assessmentId } = await params;

  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, orgId },
    select: { id: true },
  });
  if (!assessment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const requested = new Set(parsed.data.controlIds);

  const plan = await getActionPlan(assessmentId);
  const toCreate = plan.filter(
    (e) => requested.has(e.controlId) && !e.accepted,
  );

  let created = 0;
  for (const entry of toCreate) {
    // First open item of the control that doesn't already have a task.
    const item = await prisma.assessmentItem.findFirst({
      where: {
        assessmentId,
        universalControlId: entry.controlId,
        applicable: true,
        status: { in: ["not_implemented", "partial"] },
        remediationTask: null,
      },
      orderBy: { order: "asc" },
      select: { id: true },
    });
    if (!item) continue;

    const due = new Date();
    due.setDate(due.getDate() + entry.dueInDays);
    await prisma.remediationTask.create({
      data: {
        orgId,
        assessmentItemId: item.id,
        title: entry.activity,
        priority: entry.priority as Priority,
        dueDate: due,
        status: "open",
      },
    });
    await prisma.actionPlanItem.create({
      data: {
        assessmentId,
        priority: entry.priority as Priority,
        activity: entry.activity,
        ownerRole: entry.ownerRole,
        dueDate: due,
        sourceControlId: entry.controlId,
        accepted: true,
      },
    });
    created++;
  }

  await writeAudit(user.id, "compliance.actionplan.accept", assessmentId, {
    orgId,
    created,
  });
  return NextResponse.json({ created });
}
