import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  CONTINUITY_PLAN_TYPES,
  CONTINUITY_CRITICALITIES,
  CONTINUITY_CADENCES,
  CONTINUITY_STATUSES,
} from "@/lib/iso/continuity";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  planType: z.enum(CONTINUITY_PLAN_TYPES).optional(),
  criticality: z.enum(CONTINUITY_CRITICALITIES).optional(),
  description: z.string().trim().min(1).max(4000).optional(),
  rtoHours: z.number().int().min(0).max(100000).optional().nullable(),
  rpoHours: z.number().int().min(0).max(100000).optional().nullable(),
  strategy: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  testCadence: z.enum(CONTINUITY_CADENCES).optional(),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  status: z.enum(CONTINUITY_STATUSES).optional(),
  // Convenience: record that a 5.30 test was just carried out (server-stamped).
  markTested: z.boolean().optional(),
});

async function ownsPlan(orgId: string, id: string) {
  const r = await prisma.isoContinuityPlan.findUnique({
    where: { id },
    select: { orgId: true },
  });
  return !!r && r.orgId === orgId;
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
  if (!(await ownsPlan(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoContinuityPlan.update({
    where: { id, orgId },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.planType !== undefined ? { planType: d.planType } : {}),
      ...(d.criticality !== undefined ? { criticality: d.criticality } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.rtoHours !== undefined ? { rtoHours: d.rtoHours } : {}),
      ...(d.rpoHours !== undefined ? { rpoHours: d.rpoHours } : {}),
      ...(d.strategy !== undefined ? { strategy: d.strategy || null } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.testCadence !== undefined ? { testCadence: d.testCadence } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      // 5.30 — the test timestamp is stamped server-side, never client-supplied.
      ...(d.markTested ? { lastTestedAt: new Date() } : {}),
    },
  });
  await writeAudit(user.id, "iso.continuity.update", id, { orgId });
  return NextResponse.json({ ok: true });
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
  if (!(await ownsPlan(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoContinuityPlan.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.continuity.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
