import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { decideStep } from "@/lib/compliance/approvals";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  decision: z.enum(["approved", "rejected"]),
  comment: z.string().max(2000).optional(),
});

/** Approve / reject the current step (maker-checker). Admins are the checkers. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let admin;
  try {
    admin = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!admin.orgId || !(await hasPlanFeature(admin.orgId, "approvals"))) {
    return NextResponse.json({ error: "No access" }, { status: 403 });
  }
  const { id } = await params;

  // Tenant check: the request's workflow must belong to the admin's org.
  const request = await prisma.approvalRequest.findUnique({
    where: { id },
    select: {
      targetType: true,
      targetId: true,
      workflow: { select: { orgId: true } },
    },
  });
  if (!request || request.workflow.orgId !== admin.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const updated = await decideStep(
    id,
    parsed.data.decision,
    parsed.data.comment,
    admin.id,
  );
  if (!updated) {
    return NextResponse.json({ error: "Already finalised" }, { status: 409 });
  }
  // A fully approved assessment is the only thing that marks it "completed"
  // (the Compliance Journey and board views key off this status).
  if (updated.status === "approved" && request.targetType === "assessment") {
    await prisma.assessment.updateMany({
      where: { id: request.targetId, orgId: admin.orgId },
      data: { status: "completed" },
    });
  }
  await writeAudit(admin.id, "approval.decide", id, {
    decision: parsed.data.decision,
    status: updated.status,
  });
  return NextResponse.json({
    status: updated.status,
    currentStep: updated.currentStep,
  });
}
