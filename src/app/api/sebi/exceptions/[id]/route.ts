import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { EXCEPTION_RISK_RATINGS } from "@/lib/sebi/exceptions";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().min(1).max(300).optional(),
  source: z.enum(["vapt", "cyber_audit", "other"]).optional(),
  category: z
    .enum([
      "absence_of_control",
      "control_with_exceptions",
      "inconsistently_implemented",
    ])
    .optional(),
  riskRating: z.enum(EXCEPTION_RISK_RATINGS).optional(),
  boardApproved: z.boolean().optional(),
  approvedTimeline: z.string().datetime().nullable().optional(),
  closed: z.boolean().optional(),
  description: z.string().max(8000).nullable().optional(),
  notes: z.string().max(8000).nullable().optional(),
});

/** Update a CSCRF exception (categorisation, risk, board approval, closure). */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const existing = await prisma.sebiException.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const d = parsed.data;

  await prisma.sebiException.update({
    where: { id },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.source !== undefined ? { source: d.source } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(d.riskRating !== undefined ? { riskRating: d.riskRating } : {}),
      ...(d.boardApproved !== undefined
        ? { boardApproved: d.boardApproved }
        : {}),
      ...(d.approvedTimeline !== undefined
        ? {
            approvedTimeline:
              d.approvedTimeline === null ? null : new Date(d.approvedTimeline),
          }
        : {}),
      ...(d.closed !== undefined ? { closed: d.closed } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.exception.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a CSCRF exception (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiException.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiException.delete({ where: { id } });
  await writeAudit(user.id, "sebi.exception.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
