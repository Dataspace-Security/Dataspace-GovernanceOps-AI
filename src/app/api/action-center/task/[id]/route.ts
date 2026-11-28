import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { recomputeAssessment } from "@/lib/compliance/engine";

const schema = z.object({
  status: z.enum(["open", "in_progress", "blocked", "closed"]),
});

/**
 * Advance a remediation task through its lifecycle from the Action Center
 * (open → in_progress → blocked → closed). Org-scoped and audited. Closing
 * stamps closedAt; reopening clears it.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { status } = parsed.data;

  const task = await prisma.remediationTask.findFirst({
    where: { id, orgId: user.orgId },
  });
  if (!task) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.remediationTask.update({
    where: { id },
    data: {
      status,
      closedAt: status === "closed" ? new Date() : null,
    },
  });

  // Closing a remediation task resolves the underlying control: mark its
  // assessment item implemented and recompute the assessment's scores.
  let controlResolved = false;
  if (status === "closed") {
    const item = await prisma.assessmentItem.findUnique({
      where: { id: task.assessmentItemId },
      select: { id: true, assessmentId: true, status: true },
    });
    if (item && item.status !== "implemented") {
      await prisma.assessmentItem.update({
        where: { id: item.id },
        data: { status: "implemented" },
      });
      await recomputeAssessment(item.assessmentId);
      controlResolved = true;
    }
  }

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "remediation.status",
      target: id,
      meta: { status, controlResolved },
    },
  });

  return NextResponse.json({ ok: true, status, controlResolved });
import { hasPlanFeature } from "@/lib/billing";
}
