import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_AWARENESS_CADENCES,
  ISO_AWARENESS_STATUSES,
} from "@/lib/iso/awareness";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  topic: z.string().trim().min(1).max(300).optional(),
  audience: z.string().trim().max(200).optional().nullable(),
  method: z.string().trim().max(120).optional().nullable(),
  cadence: z.enum(ISO_AWARENESS_CADENCES).optional(),
  coversPolicy: z.boolean().optional(),
  coversContribution: z.boolean().optional(),
  coversImplications: z.boolean().optional(),
  audienceSize: z.number().int().min(0).max(10_000_000).optional().nullable(),
  completedCount: z.number().int().min(0).max(10_000_000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  status: z.enum(ISO_AWARENESS_STATUSES).optional(),
  /** true = log a clause 7.3 delivery now; false = clear the timestamp. */
  delivered: z.boolean().optional(),
});

async function ownsAwareness(orgId: string, id: string) {
  const r = await prisma.isoAwarenessActivity.findUnique({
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
  if (!(await ownsAwareness(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The delivery timestamp is recorded server-side so it reflects when the
  // activity actually ran (clause 7.3); `delivered: false` clears it.
  const log =
    d.delivered === undefined
      ? {}
      : d.delivered
        ? { lastDeliveredAt: new Date() }
        : { lastDeliveredAt: null };
  await prisma.isoAwarenessActivity.update({
    where: { id, orgId },
    data: {
      ...(d.topic !== undefined ? { topic: d.topic } : {}),
      ...(d.audience !== undefined ? { audience: d.audience || null } : {}),
      ...(d.method !== undefined ? { method: d.method || null } : {}),
      ...(d.cadence !== undefined ? { cadence: d.cadence } : {}),
      ...(d.coversPolicy !== undefined ? { coversPolicy: d.coversPolicy } : {}),
      ...(d.coversContribution !== undefined
        ? { coversContribution: d.coversContribution }
        : {}),
      ...(d.coversImplications !== undefined
        ? { coversImplications: d.coversImplications }
        : {}),
      ...(d.audienceSize !== undefined ? { audienceSize: d.audienceSize } : {}),
      ...(d.completedCount !== undefined
        ? { completedCount: d.completedCount }
        : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...log,
    },
  });
  await writeAudit(user.id, "iso.awareness.update", id, {
    orgId,
    ...(d.delivered !== undefined ? { delivered: d.delivered } : {}),
  });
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
  if (!(await ownsAwareness(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoAwarenessActivity.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.awareness.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
