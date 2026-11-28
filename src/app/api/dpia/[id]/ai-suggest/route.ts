import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { suggestDpiaRisks } from "@/lib/ai/operational";
import { hasPlanFeature } from "@/lib/billing";

/**
 * Suggest DPIA risks + safeguards from the processing description and add them
 * as risk rows (Admin). AI when a key is configured; deterministic fallback
 * otherwise. Nothing is auto-mitigated — the user reviews/edits each row.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
    if (user instanceof Response || !user.orgId) return user;
  if (!(await hasPlanFeature(user.orgId, "ai"))) {
    return NextResponse.json(
      { error: "This feature requires a higher plan." },
      { status: 403 },
    );
  }
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const dpia = await prisma.dpia.findUnique({ where: { id } });
  if (!dpia || dpia.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { risks, ai } = await suggestDpiaRisks(
    dpia.processingDesc || dpia.title,
  );
  await prisma.dpiaRisk.createMany({
    data: risks.map((r) => ({
      dpiaId: id,
      description: r.description,
      likelihood: r.likelihood,
      severity: r.severity,
      mitigation: r.mitigation,
    })),
  });
  await prisma.dpiaEvent.create({
    data: {
      dpiaId: id,
      action: "ai_suggested",
      note: `${risks.length} risk(s) suggested${ai ? " (AI)" : ""}`,
      actorId: user.id,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "dpia.ai_suggest", target: id },
  });

  return NextResponse.json({ ok: true, added: risks.length, ai });
}
