import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_MEASURE_CADENCES,
  ISO_MEASURE_STATUSES,
} from "@/lib/iso/monitoring";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(300).optional(),
  method: z.string().trim().max(2000).optional().nullable(),
  cadence: z.enum(ISO_MEASURE_CADENCES).optional(),
  monitorRole: z.string().trim().max(120).optional().nullable(),
  analysisCadence: z.enum(ISO_MEASURE_CADENCES).optional().nullable(),
  analysisRole: z.string().trim().max(120).optional().nullable(),
  target: z.string().trim().max(200).optional().nullable(),
  /** Recording/clearing a result re-stamps lastMeasuredAt server-side. */
  lastResult: z.string().trim().max(500).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  status: z.enum(ISO_MEASURE_STATUSES).optional(),
});

async function ownsMeasure(orgId: string, id: string) {
  const r = await prisma.isoMeasure.findUnique({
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
  if (!(await ownsMeasure(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // When a result is (re)recorded, stamp lastMeasuredAt server-side; clearing
  // the result clears the timestamp. The timestamp is never client-settable.
  const measurement =
    d.lastResult === undefined
      ? {}
      : (d.lastResult ?? "").trim()
        ? { lastResult: d.lastResult, lastMeasuredAt: new Date() }
        : { lastResult: null, lastMeasuredAt: null };
  await prisma.isoMeasure.update({
    where: { id, orgId },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.method !== undefined ? { method: d.method || null } : {}),
      ...(d.cadence !== undefined ? { cadence: d.cadence } : {}),
      ...(d.monitorRole !== undefined
        ? { monitorRole: d.monitorRole || null }
        : {}),
      ...(d.analysisCadence !== undefined
        ? { analysisCadence: d.analysisCadence || null }
        : {}),
      ...(d.analysisRole !== undefined
        ? { analysisRole: d.analysisRole || null }
        : {}),
      ...(d.target !== undefined ? { target: d.target || null } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...measurement,
    },
  });
  // Recording a (non-empty) result appends an immutable history reading so the
  // measure builds an effectiveness trend over time (clause 9.1). Clearing a
  // result never deletes history. measuredAt is the server default.
  const recorded = (d.lastResult ?? "").trim();
  if (d.lastResult !== undefined && recorded) {
    await prisma.isoMeasurement.create({
      data: { orgId, measureId: id, value: recorded },
    });
  }
  await writeAudit(user.id, "iso.measure.update", id, { orgId });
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
  if (!(await ownsMeasure(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoMeasure.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.measure.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
