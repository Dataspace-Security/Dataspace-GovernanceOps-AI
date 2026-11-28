import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { SEBI_OBLIGATION_KEYS } from "@/lib/sebi/obligations";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  obligationKey: z
    .string()
    .refine((k) => SEBI_OBLIGATION_KEYS.has(k), "unknown-obligation"),
  // mark this obligation completed "now"
  markComplete: z.boolean().optional(),
  // explicit completion date (ISO), or null to clear
  lastCompletedAt: z.string().datetime().nullable().optional(),
  owner: z.string().max(120).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
});

/** Upsert a SEBI obligation tracking record (tenant-scoped, entitlement-gated). */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const { obligationKey, markComplete, lastCompletedAt, owner, notes } =
    parsed.data;

  const completedAt = markComplete
    ? new Date()
    : lastCompletedAt === undefined
      ? undefined
      : lastCompletedAt === null
        ? null
        : new Date(lastCompletedAt);

  const record = await prisma.sebiObligationRecord.upsert({
    where: { orgId_obligationKey: { orgId, obligationKey } },
    update: {
      ...(completedAt !== undefined ? { lastCompletedAt: completedAt } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(notes !== undefined ? { notes } : {}),
    },
    create: {
      orgId,
      obligationKey,
      lastCompletedAt: completedAt ?? null,
      owner: owner ?? null,
      notes: notes ?? null,
    },
    select: { id: true, lastCompletedAt: true },
  });

  await writeAudit(user.id, "sebi.obligation.update", record.id, {
    orgId,
    obligationKey,
    markComplete: Boolean(markComplete),
  });

  return NextResponse.json({
    ok: true,
    lastCompletedAt: record.lastCompletedAt,
  });
import { hasPlanFeature } from "@/lib/billing";
}
