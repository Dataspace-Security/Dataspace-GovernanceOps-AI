import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { draftAssetRisks } from "@/lib/iso/ai";
import { writeAudit } from "@/lib/audit";

const acceptItem = z.object({
  assetName: z.string().trim().max(300).optional().nullable(),
  title: z.string().trim().min(1).max(300),
  likelihood: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
});

const bodySchema = z.object({
  accept: z.array(acceptItem).min(1).max(64).optional(),
});

/**
 * Asset-driven risk identification (ISO 27005). With no `accept`, returns
 * candidate risks derived from the active asset inventory (preview). With
 * `accept`, creates the chosen candidates as mitigate-risks in the register.
 * Gated to iso_27001; org-scoped; audited.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }

  // ── Accept branch: create the chosen candidates ──
  if (parsed.data.accept && parsed.data.accept.length > 0) {
    const items = parsed.data.accept;
    await prisma.isoRiskItem.createMany({
      data: items.map((c) => ({
        orgId,
        title: c.title,
        asset: c.assetName || null,
        likelihood: c.likelihood,
        impact: c.impact,
        treatment: "mitigate",
        controlCodes: c.controlCodes,
      })),
    });
    await writeAudit(user.id, "iso.risk.from_assets", orgId, {
      orgId,
      created: items.length,
    });
    return NextResponse.json({ created: items.length }, { status: 201 });
  }

  // ── Preview branch: derive candidates from the active asset inventory ──
  const [assets, existing] = await Promise.all([
    prisma.isoAsset.findMany({
      where: { orgId, status: "active" },
      orderBy: { createdAt: "desc" },
      select: { name: true, assetType: true, classification: true },
    }),
    prisma.isoRiskItem.findMany({
      where: { orgId },
      select: { title: true },
    }),
  ]);
  const { candidates, ai } = await draftAssetRisks(assets);
  // Drop candidates whose title already exists in the register (idempotent).
  const seen = new Set(existing.map((r) => r.title.trim().toLowerCase()));
  const fresh = candidates.filter(
    (c) => !seen.has(c.title.trim().toLowerCase()),
  );
  return NextResponse.json({
    candidates: fresh,
    ai,
    assetCount: assets.length,
  });
import { hasPlanFeature } from "@/lib/billing";
}
