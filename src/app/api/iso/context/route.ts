import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_CONTEXT_KINDS,
  ISO_CONTEXT_CATEGORIES,
  ISO_CONTEXT_NATURES,
  ISO_CONTEXT_STATUSES,
} from "@/lib/iso/context";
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
  context: z.enum(ISO_CONTEXT_KINDS).default("external"),
  category: z.enum(ISO_CONTEXT_CATEGORIES).default("other"),
  description: z.string().trim().min(1).max(4000),
  implication: z.string().trim().max(4000).optional().nullable(),
  nature: z.enum(ISO_CONTEXT_NATURES).default("threat"),
  status: z.enum(ISO_CONTEXT_STATUSES).default("active"),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  nextReviewDate: dateStr.optional().nullable(),
});

/**
 * Context & issues register (clause 4.1). Gated to iso_27001; org-scoped;
 * audited. POST creates an issue.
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
  const row = await prisma.isoContextIssue.create({
    data: {
      orgId,
      title: d.title,
      context: d.context,
      category: d.category,
      description: d.description,
      implication: d.implication || null,
      nature: d.nature,
      status: d.status,
      ownerRole: d.ownerRole || null,
      nextReviewDate: d.nextReviewDate
        ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
        : null,
    },
  });
  await writeAudit(user.id, "iso.context.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
