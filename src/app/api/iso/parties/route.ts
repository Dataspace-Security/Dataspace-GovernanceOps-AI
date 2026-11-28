import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_PARTY_CATEGORIES,
  ISO_PARTY_INFLUENCES,
  ISO_PARTY_STATUSES,
} from "@/lib/iso/parties";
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
  name: z.string().trim().min(1).max(200),
  category: z.enum(ISO_PARTY_CATEGORIES).default("external"),
  needs: z.string().trim().min(1).max(4000),
  howAddressed: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  influence: z.enum(ISO_PARTY_INFLUENCES).default("medium"),
  status: z.enum(ISO_PARTY_STATUSES).default("active"),
  nextReviewDate: dateStr.optional().nullable(),
});

/**
 * Interested parties register (clause 4.2). Gated to iso_27001; org-scoped;
 * audited. POST creates a party.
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
  const row = await prisma.isoInterestedParty.create({
    data: {
      orgId,
      name: d.name,
      category: d.category,
      needs: d.needs,
      howAddressed: d.howAddressed || null,
      ownerRole: d.ownerRole || null,
      influence: d.influence,
      status: d.status,
      nextReviewDate: d.nextReviewDate
        ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
        : null,
    },
  });
  await writeAudit(user.id, "iso.party.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
