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

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  planType: z.enum(CONTINUITY_PLAN_TYPES).default("ict_service"),
  criticality: z.enum(CONTINUITY_CRITICALITIES).default("medium"),
  description: z.string().trim().min(1).max(4000),
  rtoHours: z.number().int().min(0).max(100000).optional().nullable(),
  rpoHours: z.number().int().min(0).max(100000).optional().nullable(),
  strategy: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  testCadence: z.enum(CONTINUITY_CADENCES).default("annual"),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  status: z.enum(CONTINUITY_STATUSES).default("active"),
});

/**
 * Business continuity & ICT readiness register (Annex A 5.29 / 5.30). Gated to
 * iso_27001; org-scoped; audited. POST creates a continuity plan.
 */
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
  const row = await prisma.isoContinuityPlan.create({
    data: {
      orgId,
      name: d.name,
      planType: d.planType,
      criticality: d.criticality,
      description: d.description,
      rtoHours: d.rtoHours ?? null,
      rpoHours: d.rpoHours ?? null,
      strategy: d.strategy || null,
      ownerRole: d.ownerRole || null,
      testCadence: d.testCadence,
      controlCodes: d.controlCodes ?? [],
      status: d.status,
    },
  });
  await writeAudit(user.id, "iso.continuity.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
