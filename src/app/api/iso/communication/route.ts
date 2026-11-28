import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_COMMUNICATION_DIRECTIONS,
  ISO_COMMUNICATION_CADENCES,
} from "@/lib/iso/communication";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  topic: z.string().trim().min(1).max(300),
  direction: z.enum(ISO_COMMUNICATION_DIRECTIONS).default("internal"),
  audience: z.string().trim().max(300).optional().nullable(),
  channel: z.string().trim().max(300).optional().nullable(),
  cadence: z.enum(ISO_COMMUNICATION_CADENCES).default("quarterly"),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
});

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const row = await prisma.isoCommunication.create({
    data: {
      orgId,
      topic: d.topic,
      direction: d.direction,
      audience: d.audience || null,
      channel: d.channel || null,
      cadence: d.cadence,
      ownerRole: d.ownerRole || null,
      controlCodes: d.controlCodes,
    },
  });
  await writeAudit(user.id, "iso.communication.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
