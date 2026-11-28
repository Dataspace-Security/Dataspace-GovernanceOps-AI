import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { nextDueDate } from "@/lib/iso/obligations";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  /** "complete" closes it and rolls the next occurrence for recurring cadences. */
  action: z.enum(["complete", "reopen"]),
});

async function ownObligation(orgId: string, id: string) {
  const o = await prisma.isoObligation.findUnique({
    where: { id },
    select: {
      orgId: true,
      dueDate: true,
      cadence: true,
      type: true,
      title: true,
      ownerRole: true,
    },
  });
  return o && o.orgId === orgId ? o : null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const o = await ownObligation(orgId, id);
  if (!o) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }

  if (parsed.data.action === "reopen") {
    await prisma.isoObligation.update({
      where: { id },
      data: { status: "upcoming", completedAt: null },
    });
    await writeAudit(user.id, "iso.obligation.reopen", id, { orgId });
    return NextResponse.json({ ok: true });
  }

  // Complete: close this one and, for recurring cadences, roll the next due date.
  const next = nextDueDate(o.dueDate, o.cadence);
  await prisma.isoObligation.update({
    where: { id },
    data: { status: "completed", completedAt: new Date() },
  });
  let rolledId: string | null = null;
  if (next) {
    const rolled = await prisma.isoObligation.create({
      data: {
        orgId,
        type: o.type,
        title: o.title,
        ownerRole: o.ownerRole,
        dueDate: next,
        cadence: o.cadence,
      },
      select: { id: true },
    });
    rolledId = rolled.id;
  }
  await writeAudit(user.id, "iso.obligation.complete", id, {
    orgId,
    rolledId,
  });
  return NextResponse.json({ ok: true, rolledId });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await ownObligation(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoObligation.delete({ where: { id } });
  await writeAudit(user.id, "iso.obligation.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
