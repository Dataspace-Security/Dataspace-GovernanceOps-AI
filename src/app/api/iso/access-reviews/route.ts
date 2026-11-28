import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ACCESS_REVIEW_CADENCES,
  ACCESS_REVIEW_STATUSES,
} from "@/lib/iso/access-review";
import { writeAudit } from "@/lib/audit";

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  scope: z.string().trim().min(1).max(200),
  reviewerRole: z.string().trim().max(120).optional().nullable(),
  cadence: z.enum(ACCESS_REVIEW_CADENCES).default("quarterly"),
  status: z.enum(ACCESS_REVIEW_STATUSES).default("planned"),
  dueDate: dateStr.optional().nullable(),
  entriesReviewed: z.number().int().min(0).max(1000000).optional().nullable(),
  accessRevoked: z.number().int().min(0).max(1000000).optional().nullable(),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

/**
 * Periodic access-review (recertification) campaigns (Annex A 5.18). Gated to
 * iso_27001; org-scoped; audited. POST creates a campaign.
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
  const row = await prisma.isoAccessReview.create({
    data: {
      orgId,
      name: d.name,
      scope: d.scope,
      reviewerRole: d.reviewerRole || null,
      cadence: d.cadence,
      status: d.status,
      dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
      completedAt: d.status === "completed" ? new Date() : null,
      entriesReviewed: d.entriesReviewed ?? null,
      accessRevoked: d.accessRevoked ?? null,
      controlCodes: d.controlCodes ?? [],
      notes: d.notes || null,
    },
  });
  await writeAudit(user.id, "iso.access_review.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
