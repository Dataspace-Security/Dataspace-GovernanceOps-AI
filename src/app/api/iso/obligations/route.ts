import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_CADENCES,
  ISO_OBLIGATION_TYPES,
  suggestedObligations,
} from "@/lib/iso/obligations";
import { writeAudit } from "@/lib/audit";

const TYPE_KEYS = ISO_OBLIGATION_TYPES.map((t) => t.key) as [
  string,
  ...string[],
];

const createSchema = z.object({
  type: z.enum(TYPE_KEYS),
  title: z.string().trim().min(1).max(200),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  dueDate: z.string().trim().min(1),
  cadence: z.enum(ISO_CADENCES),
});

const seedSchema = z.object({ action: z.literal("seed") });

/**
 * Create an ISMS obligation, or `{action:"seed"}` to generate the standard
 * schedule (annual internal audit / management review / risk review, plus
 * surveillance + recertification derived from the certification record).
 * Seeding skips obligation types already present.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => null);

  if (seedSchema.safeParse(body).success) {
    const [cert, existing] = await Promise.all([
      prisma.isoCertification.findUnique({
        where: { orgId },
        select: { nextAuditDate: true, expiresAt: true },
      }),
      prisma.isoObligation.findMany({
        where: { orgId, status: { not: "completed" } },
        select: { type: true },
      }),
    ]);
    const have = new Set(existing.map((o) => o.type));
    const toCreate = suggestedObligations(cert, new Date()).filter(
      (o) => !have.has(o.type),
    );
    if (toCreate.length > 0) {
      await prisma.isoObligation.createMany({
        data: toCreate.map((o) => ({
          orgId,
          type: o.type,
          title: o.title,
          ownerRole: o.ownerRole,
          dueDate: o.dueDate,
          cadence: o.cadence,
        })),
      });
    }
    await writeAudit(user.id, "iso.obligation.seed", orgId, {
      orgId,
      created: toCreate.length,
    });
    return NextResponse.json({ ok: true, created: toCreate.length });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const created = await prisma.isoObligation.create({
    data: {
      orgId,
      type: d.type,
      title: d.title,
      ownerRole: d.ownerRole || null,
      dueDate: new Date(d.dueDate),
      cadence: d.cadence,
    },
    select: { id: true },
  });
  await writeAudit(user.id, "iso.obligation.create", created.id, { orgId });
  return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
