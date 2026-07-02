import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { openRequest } from "@/lib/compliance/approvals";
import { writeAudit } from "@/lib/audit";

async function gate(orgId: string) {
  return hasPlanFeature(orgId, "approvals");
}

const schema = z.object({
  kind: z.enum(["assessment", "policy", "exception", "risk_acceptance"]),
  targetType: z.string().min(1).max(60),
  targetId: z.string().min(1),
});

/** Approval queue for the org (pending requests + their steps). */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await gate(orgId))) {
    return NextResponse.json(
      { error: "Upgrade required", upgradeTo: upgradePlanFor("approvals") },
      { status: 503 },
    );
  }
  const requests = await prisma.approvalRequest.findMany({
    where: { workflow: { orgId } },
    orderBy: { createdAt: "desc" },
    include: {
      workflow: { select: { kind: true } },
      approvalSteps: { orderBy: { order: "asc" } },
    },
  });
  return NextResponse.json({ requests });
}

/** Open a maker-checker request. */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await gate(orgId))) {
    return NextResponse.json(
      {
        error: "Approval workflows require an upgrade.",
        upgradeTo: upgradePlanFor("approvals"),
      },
      { status: 503 },
    );
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { kind, targetType, targetId } = parsed.data;
  const request = await openRequest(orgId, kind, targetType, targetId);
  await writeAudit(user.id, "approval.open", request.id, { kind, targetType });
  return NextResponse.json({ requestId: request.id });
}
