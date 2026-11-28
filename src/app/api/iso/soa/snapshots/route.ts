import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { soaSummary } from "@/lib/iso/soa";
import type {
  SoaSnapshotEntry,
  SoaSnapshotSummary,
} from "@/lib/iso/soa-snapshot";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  label: z.string().trim().max(200).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
});

/**
 * Capture a point-in-time snapshot of the current Statement of Applicability
 * (the SoA is a controlled document — clause 7.5). Gated to iso_27001;
 * org-scoped; audited.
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

  const rows = await prisma.isoSoaEntry.findMany({
    where: { orgId },
    select: {
      controlCode: true,
      applicable: true,
      justification: true,
      status: true,
      owner: true,
    },
  });
  const s = soaSummary(rows);
  const summary: SoaSnapshotSummary = {
    applicable: s.applicable,
    implemented: s.implemented,
    justified: s.justified,
    completenessPct: s.completenessPct,
    implementedPct: s.implementedPct,
  };
  const entries: SoaSnapshotEntry[] = rows.map((r) => ({
    controlCode: r.controlCode,
    applicable: r.applicable,
    status: r.status,
    justification: r.justification ?? "",
    owner: r.owner ?? "",
  }));

  const label =
    parsed.data.label?.trim() ||
    `Snapshot ${new Date().toISOString().slice(0, 10)}`;

  const snap = await prisma.isoSoaSnapshot.create({
    data: {
      orgId,
      label,
      capturedByName: user.name ?? user.email ?? null,
      note: parsed.data.note || null,
      summary,
      entries,
    },
  });
  await writeAudit(user.id, "iso.soa.snapshot", snap.id, { orgId });
  return NextResponse.json({ ok: true, id: snap.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
