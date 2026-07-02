import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const schema = z.object({
  controlId: z.string().min(1),
  ownerLabel: z.string().max(200).nullable().optional(),
  reviewerLabel: z.string().max(200).nullable().optional(),
  lastReviewedAt: z.string().datetime().nullable().optional(),
});

/** Upsert per-org control ownership (Admin/DPO only, audited). */
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { controlId, ownerLabel, reviewerLabel, lastReviewedAt } = parsed.data;

  const data = {
    ownerLabel: ownerLabel ?? null,
    reviewerLabel: reviewerLabel ?? null,
    lastReviewedAt: lastReviewedAt ? new Date(lastReviewedAt) : null,
  };

  const row = await prisma.controlOwnership.upsert({
    where: { orgId_controlId: { orgId: user.orgId, controlId } },
    update: data,
    create: { orgId: user.orgId, controlId, ...data },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "control.ownership.update",
      target: controlId,
    },
  });

  return NextResponse.json({ ok: true, ownership: row });
}
