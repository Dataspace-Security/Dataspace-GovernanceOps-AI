import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_OBJECTIVE_STATUSES } from "@/lib/iso/objectives";
import { writeAudit } from "@/lib/audit";

// YYYY-MM-DD that is also a real calendar date (rejects 2026-13-45, 2026-02-30).
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");

const schema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  metric: z.string().trim().max(300).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  baseline: z.number().finite().optional().nullable(),
  target: z.number().finite().optional().nullable(),
  current: z.number().finite().optional().nullable(),
  dueDate: dateStr.optional().nullable(),
  status: z.enum(ISO_OBJECTIVE_STATUSES).default("planned"),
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
  const obj = await prisma.isoObjective.create({
    data: {
      orgId,
      title: d.title,
      description: d.description || null,
      ownerRole: d.ownerRole || null,
      metric: d.metric || null,
      unit: d.unit || null,
      baseline: d.baseline ?? null,
      target: d.target ?? null,
      current: d.current ?? null,
      dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
      status: d.status,
      controlCodes: d.controlCodes,
    },
  });
  await writeAudit(user.id, "iso.objective.create", obj.id, { orgId });
  return NextResponse.json({ ok: true, id: obj.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
