import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_ROLE_AREAS, ISO_ROLE_STATUSES } from "@/lib/iso/roles";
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
  roleTitle: z.string().trim().min(1).max(200),
  assignee: z.string().trim().max(200).optional().nullable(),
  responsibilities: z.string().trim().min(1).max(4000),
  authority: z.string().trim().max(4000).optional().nullable(),
  area: z.enum(ISO_ROLE_AREAS).default("governance"),
  ensuresConformance: z.boolean().default(false),
  reportsPerformance: z.boolean().default(false),
  status: z.enum(ISO_ROLE_STATUSES).default("active"),
  nextReviewDate: dateStr.optional().nullable(),
});

/**
 * Roles, responsibilities & authorities register (clause 5.3). Gated to
 * iso_27001; org-scoped; audited. POST creates a role.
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
  const row = await prisma.isoRole.create({
    data: {
      orgId,
      roleTitle: d.roleTitle,
      assignee: d.assignee || null,
      responsibilities: d.responsibilities,
      authority: d.authority || null,
      area: d.area,
      ensuresConformance: d.ensuresConformance,
      reportsPerformance: d.reportsPerformance,
      status: d.status,
      nextReviewDate: d.nextReviewDate
        ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
        : null,
    },
  });
  await writeAudit(user.id, "iso.role.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
