import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_CHANGE_TYPES, ISO_CHANGE_STATUSES } from "@/lib/iso/changes";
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
  description: z.string().trim().min(1).max(4000),
  reason: z.string().trim().max(2000).optional().nullable(),
  impact: z.string().trim().max(4000).optional().nullable(),
  changeType: z.enum(ISO_CHANGE_TYPES).default("process"),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(ISO_CHANGE_STATUSES).default("proposed"),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  targetDate: dateStr.optional().nullable(),
});

/**
 * ISMS change log (clause 6.3). Gated to iso_27001; org-scoped; audited. POST
 * records a planned change.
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
  const row = await prisma.isoChange.create({
    data: {
      orgId,
      title: d.title,
      description: d.description,
      reason: d.reason || null,
      impact: d.impact || null,
      changeType: d.changeType,
      ownerRole: d.ownerRole || null,
      status: d.status,
      controlCodes: d.controlCodes,
      targetDate: d.targetDate
        ? new Date(`${d.targetDate}T00:00:00.000Z`)
        : null,
      // If recorded directly as implemented, stamp completion now.
      implementedAt: d.status === "implemented" ? new Date() : null,
    },
  });
  await writeAudit(user.id, "iso.change.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
