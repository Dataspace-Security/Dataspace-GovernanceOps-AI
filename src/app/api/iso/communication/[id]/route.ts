import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_COMMUNICATION_DIRECTIONS,
  ISO_COMMUNICATION_CADENCES,
  ISO_COMMUNICATION_STATUSES,
} from "@/lib/iso/communication";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  topic: z.string().trim().min(1).max(300).optional(),
  direction: z.enum(ISO_COMMUNICATION_DIRECTIONS).optional(),
  audience: z.string().trim().max(300).optional().nullable(),
  channel: z.string().trim().max(300).optional().nullable(),
  cadence: z.enum(ISO_COMMUNICATION_CADENCES).optional(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  status: z.enum(ISO_COMMUNICATION_STATUSES).optional(),
  /** true = log a clause 7.4 communication now; false = clear the timestamp. */
  communicated: z.boolean().optional(),
});

async function ownsCommunication(orgId: string, id: string) {
  const r = await prisma.isoCommunication.findUnique({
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
  if (!(await ownsCommunication(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The communication timestamp is recorded server-side so it reflects when the
  // communication actually happened (clause 7.4); `communicated: false` clears it.
  const logged =
    d.communicated === undefined
      ? {}
      : d.communicated
        ? { lastCommunicatedAt: new Date() }
        : { lastCommunicatedAt: null };
  await prisma.isoCommunication.update({
    where: { id, orgId },
    data: {
      ...(d.topic !== undefined ? { topic: d.topic } : {}),
      ...(d.direction !== undefined ? { direction: d.direction } : {}),
      ...(d.audience !== undefined ? { audience: d.audience || null } : {}),
      ...(d.channel !== undefined ? { channel: d.channel || null } : {}),
      ...(d.cadence !== undefined ? { cadence: d.cadence } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...logged,
    },
  });
  await writeAudit(user.id, "iso.communication.update", id, {
    orgId,
    ...(d.communicated !== undefined ? { communicated: d.communicated } : {}),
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
  if (!(await ownsCommunication(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoCommunication.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.communication.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
