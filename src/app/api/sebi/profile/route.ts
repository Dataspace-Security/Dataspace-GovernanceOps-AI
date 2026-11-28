import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasRole } from "@/lib/utils";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { isReCategory, isReType } from "@/lib/sebi/profile";

export const dynamic = "force-dynamic";

const schema = z.object({
  reType: z.string().min(1).max(80).refine(isReType, "unknown-re-type"),
  reCategory: z.string().refine(isReCategory, "unknown-re-category"),
  thresholds: z.record(z.string(), z.unknown()).optional(),
  notes: z.string().max(4000).optional(),
  // Set true only by an ADMIN/SUPER_ADMIN to override a self-declared category.
  override: z.boolean().optional(),
});

/** Load the current org's SEBI RE profile (null if not set yet). */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }
  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });
  return NextResponse.json({ profile });
}

/** Upsert the SEBI RE profile (tenant-scoped). Requires SEBI entitlement. */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan. Add it from Frameworks." },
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
  const { reType, reCategory, notes, override } = parsed.data;
  const thresholds = parsed.data.thresholds as
    Prisma.InputJsonValue | undefined;

  // Only admins may stamp an override; everyone else self-declares.
  const isAdmin = hasRole(user.role, "ADMIN");
  const categorySource =
    override && isAdmin ? "admin_override" : "self_declared";
  if (override && !isAdmin) {
    return NextResponse.json(
      { error: "Only an administrator can override the RE category." },
      { status: 403 },
    );
  }

  const profile = await prisma.sebiProfile.upsert({
    where: { orgId },
    update: {
      reType,
      reCategory,
      categorySource,
      thresholds: thresholds ?? undefined,
      notes: notes ?? null,
    },
    create: {
      orgId,
      reType,
      reCategory,
      categorySource,
      thresholds: thresholds ?? undefined,
      notes: notes ?? null,
    },
  });

  await writeAudit(user.id, "sebi.profile.upsert", profile.id, {
    orgId,
    reType,
    reCategory,
    categorySource,
  });

  return NextResponse.json({ profileId: profile.id, categorySource });
import { hasPlanFeature } from "@/lib/billing";
}
