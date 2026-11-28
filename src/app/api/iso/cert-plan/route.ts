import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { draftCertificationPlan } from "@/lib/iso/ai";
import { BAND_LABEL } from "@/lib/iso/readiness";
import { writeAudit } from "@/lib/audit";

/**
 * Draft the "Path to certified" plan, grounded in the org's live ISMS state
 * (Stage 1 + Stage 2 readiness gates, the certification lifecycle stage and the
 * readiness forecast). AI prose when a key is configured; deterministic
 * fallback otherwise. The phases, ordering, actions and day windows are always
 * deterministic — the AI only rewrites the prose.
 */
export async function POST() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [w, cert] = await Promise.all([
    getIsoWorkspace(orgId),
    prisma.isoCertification.findUnique({
      where: { orgId },
      select: { stage: true, certBody: true, nextAuditDate: true },
    }),
  ]);

  const stage = cert?.stage ?? "preparation";
  const certified = stage === "certified";

  const { plan, ai } = await draftCertificationPlan({
    readinessOverall: w.readiness.overall,
    readinessBand: BAND_LABEL[w.readiness.band] ?? w.readiness.band,
    certStage: stage,
    certified,
    forecast: {
      certDays: w.forecast.certDays,
      stage1Days: w.forecast.stage1Days,
      stage2Days: w.forecast.stage2Days,
    },
    stage1: {
      ready: w.stage1.ready,
      passed: w.stage1.passed,
      total: w.stage1.total,
      items: w.stage1.items.map((it) => ({
        key: it.key,
        label: it.label,
        status: it.status,
        fixHref: it.fixHref,
        fixLabel: it.fixLabel,
      })),
    },
    stage2: {
      ready: w.stage2.ready,
      passed: w.stage2.passed,
      total: w.stage2.total,
      items: w.stage2.items.map((it) => ({
        key: it.key,
        label: it.label,
        status: it.status,
        fixHref: it.fixHref,
        fixLabel: it.fixLabel,
      })),
    },
    certBody: cert?.certBody ?? null,
    nextAuditDate: cert?.nextAuditDate
      ? cert.nextAuditDate.toISOString().slice(0, 10)
      : null,
  });

  await writeAudit(user.id, "iso.cert_plan.draft", orgId, { orgId, ai });
  return NextResponse.json({ plan, ai });
import { hasPlanFeature } from "@/lib/billing";
}
