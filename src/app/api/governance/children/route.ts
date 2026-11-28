import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Children's-data §9 config (CHL). Upserts the org-level attestations and toggles
 * the public age-gate share token. Admin + org, audited, one row per org.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const schema = z.object({
  ageVerificationMethod: z
    .enum([
      "self_declared",
      "id_document",
      "digital_locker",
      "payment_card",
      "other",
    ])
    .default("self_declared"),
  trackingRestricted: z.boolean().default(false),
  targetedAdsRestricted: z.boolean().default(false),
  detrimentAssessed: z.boolean().default(false),
  notes: z.string().max(2000).optional().nullable(),
  publicEnabled: z.boolean().default(false),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const orgId = user.orgId!;

  const existing = await prisma.childrenConfig.findUnique({ where: { orgId } });
  // Mint a token the first time the public age-gate is enabled.
  const publicToken =
    d.publicEnabled && !existing?.publicToken
      ? randomUUID().replace(/-/g, "")
      : (existing?.publicToken ?? null);

  const data = {
    ageVerificationMethod: d.ageVerificationMethod,
    trackingRestricted: d.trackingRestricted,
    targetedAdsRestricted: d.targetedAdsRestricted,
    detrimentAssessed: d.detrimentAssessed,
    notes: d.notes?.trim() || null,
    publicEnabled: d.publicEnabled,
    publicToken,
  };
  await prisma.childrenConfig.upsert({
    where: { orgId },
    create: { orgId, ...data },
    update: data,
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "children.config", target: orgId },
  });
  return NextResponse.json({ ok: true, publicToken });
import { hasPlanFeature } from "@/lib/billing";
}
