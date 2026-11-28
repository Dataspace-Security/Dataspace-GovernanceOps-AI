import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_IMPROVEMENT_SOURCES,
  ISO_IMPROVEMENT_STATUSES,
  ISO_IMPROVEMENT_PRIORITIES,
} from "@/lib/iso/improvement";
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
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4000),
  source: z.enum(ISO_IMPROVEMENT_SOURCES).default("suggestion"),
  benefit: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  priority: z.enum(ISO_IMPROVEMENT_PRIORITIES).default("medium"),
  status: z.enum(ISO_IMPROVEMENT_STATUSES).default("proposed"),
  targetDate: dateStr.optional().nullable(),
});

/**
 * Continual improvement / OFI log (clause 10.1). Gated to iso_27001; org-scoped;
 * audited. POST creates an opportunity.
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
  const row = await prisma.isoImprovement.create({
    data: {
      orgId,
      title: d.title,
      description: d.description,
      source: d.source,
      benefit: d.benefit || null,
      ownerRole: d.ownerRole || null,
      priority: d.priority,
      status: d.status,
      targetDate: d.targetDate
        ? new Date(`${d.targetDate}T00:00:00.000Z`)
        : null,
      completedAt: d.status === "implemented" ? new Date() : null,
    },
  });
  await writeAudit(user.id, "iso.improvement.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
