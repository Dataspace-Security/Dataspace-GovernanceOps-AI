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

const patchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  scope: z.string().trim().min(1).max(200).optional(),
  reviewerRole: z.string().trim().max(120).optional().nullable(),
  cadence: z.enum(ACCESS_REVIEW_CADENCES).optional(),
  status: z.enum(ACCESS_REVIEW_STATUSES).optional(),
  dueDate: dateStr.optional().nullable(),
  entriesReviewed: z.number().int().min(0).max(1000000).optional().nullable(),
  accessRevoked: z.number().int().min(0).max(1000000).optional().nullable(),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

async function ownsReview(orgId: string, id: string) {
  const r = await prisma.isoAccessReview.findUnique({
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
  if (!(await ownsReview(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // completedAt is stamped server-side when status moves to/away from completed.
  const completed =
    d.status === undefined
      ? {}
      : d.status === "completed"
        ? { completedAt: new Date() }
        : { completedAt: null };
  await prisma.isoAccessReview.update({
    where: { id, orgId },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.scope !== undefined ? { scope: d.scope } : {}),
      ...(d.reviewerRole !== undefined
        ? { reviewerRole: d.reviewerRole || null }
        : {}),
      ...(d.cadence !== undefined ? { cadence: d.cadence } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.dueDate !== undefined
        ? {
            dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
          }
        : {}),
      ...(d.entriesReviewed !== undefined
        ? { entriesReviewed: d.entriesReviewed }
        : {}),
      ...(d.accessRevoked !== undefined
        ? { accessRevoked: d.accessRevoked }
        : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      ...completed,
    },
  });
  await writeAudit(user.id, "iso.access_review.update", id, { orgId });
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
  if (!(await ownsReview(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoAccessReview.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.access_review.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
