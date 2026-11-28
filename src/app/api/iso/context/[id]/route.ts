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

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  context: z.enum(ISO_CONTEXT_KINDS).optional(),
  category: z.enum(ISO_CONTEXT_CATEGORIES).optional(),
  description: z.string().trim().min(1).max(4000).optional(),
  implication: z.string().trim().max(4000).optional().nullable(),
  nature: z.enum(ISO_CONTEXT_NATURES).optional(),
  status: z.enum(ISO_CONTEXT_STATUSES).optional(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  nextReviewDate: dateStr.optional().nullable(),
  /** true = stamp a 4.1 review now; false = clear it. */
  reviewed: z.boolean().optional(),
});

async function ownsIssue(orgId: string, id: string) {
  const r = await prisma.isoContextIssue.findUnique({
    where: { id },
    select: { orgId: true },
  });
  return !!r && r.orgId === orgId;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await ownsIssue(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The review timestamp is recorded server-side so it reflects when the
  // relevance review actually happened (clause 4.1); `reviewed: false` clears it.
  const review =
    d.reviewed === undefined
      ? {}
      : d.reviewed
        ? { lastReviewedAt: new Date() }
        : { lastReviewedAt: null };
  await prisma.isoContextIssue.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.context !== undefined ? { context: d.context } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.implication !== undefined
        ? { implication: d.implication || null }
        : {}),
      ...(d.nature !== undefined ? { nature: d.nature } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.nextReviewDate !== undefined
        ? {
            nextReviewDate: d.nextReviewDate
              ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...review,
    },
  });
  await writeAudit(user.id, "iso.context.update", id, {
    orgId,
    ...(d.reviewed !== undefined ? { reviewed: d.reviewed } : {}),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await ownsIssue(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoContextIssue.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.context.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
