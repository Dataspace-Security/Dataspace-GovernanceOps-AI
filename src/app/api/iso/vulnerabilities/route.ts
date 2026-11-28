import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  VULN_CATEGORIES,
  VULN_SEVERITIES,
  VULN_SOURCES,
  VULN_STATUSES,
} from "@/lib/iso/vulnerability";
import { writeAudit } from "@/lib/audit";

// YYYY-MM-DD that is also a real calendar date.
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.enum(VULN_CATEGORIES).default("vulnerability"),
  severity: z.enum(VULN_SEVERITIES).default("medium"),
  source: z.enum(VULN_SOURCES).default("scan"),
  reference: z.string().trim().max(200).optional().nullable(),
  affectedAsset: z.string().trim().max(200).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(VULN_STATUSES).default("open"),
  dueDate: dateStr.optional().nullable(),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

/**
 * Technical vulnerability, patch & backup-test register (Annex A 8.8 / 8.13).
 * Gated to iso_27001; org-scoped; audited. POST creates an item.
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
  const row = await prisma.isoVulnerability.create({
    data: {
      orgId,
      title: d.title,
      category: d.category,
      severity: d.severity,
      source: d.source,
      reference: d.reference || null,
      affectedAsset: d.affectedAsset || null,
      ownerRole: d.ownerRole || null,
      status: d.status,
      dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
      resolvedAt: d.status === "resolved" ? new Date() : null,
      controlCodes: d.controlCodes ?? [],
      notes: d.notes || null,
    },
  });
  await writeAudit(user.id, "iso.vulnerability.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
