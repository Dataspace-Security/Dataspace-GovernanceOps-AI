import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_AWARENESS_CADENCES } from "@/lib/iso/awareness";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  topic: z.string().trim().min(1).max(300),
  audience: z.string().trim().max(200).optional().nullable(),
  method: z.string().trim().max(120).optional().nullable(),
  cadence: z.enum(ISO_AWARENESS_CADENCES).default("annual"),
  coversPolicy: z.boolean().default(false),
  coversContribution: z.boolean().default(false),
  coversImplications: z.boolean().default(false),
  audienceSize: z.number().int().min(0).max(10_000_000).optional().nullable(),
  completedCount: z.number().int().min(0).max(10_000_000).optional().nullable(),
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
  const row = await prisma.isoAwarenessActivity.create({
    data: {
      orgId,
      topic: d.topic,
      audience: d.audience || null,
      method: d.method || null,
      cadence: d.cadence,
      coversPolicy: d.coversPolicy,
      coversContribution: d.coversContribution,
      coversImplications: d.coversImplications,
      audienceSize: d.audienceSize ?? null,
      completedCount: d.completedCount ?? null,
      ownerRole: d.ownerRole || null,
      controlCodes: d.controlCodes,
    },
  });
  await writeAudit(user.id, "iso.awareness.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
