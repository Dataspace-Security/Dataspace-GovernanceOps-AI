import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { rateLimit } from "@/lib/rateLimit";
import {
  getAssessmentForOrg,
  groupByControl,
  getActionPlan,
} from "@/lib/compliance/queries";
import { aiEnabled, enrichAssessment } from "@/lib/ai";
import { writeAudit } from "@/lib/audit";

/**
 * AI enrichment ("generate"). Gated to plans with `feature:ai`, rate-limited.
 * Grounds the model in our control text + DB section references and validates the
 * output against a schema. On no key / AI failure it falls back to a rule-based
 * enrichment and returns `mode:"rule"` — it never errors.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  if (!(await hasPlanFeature(orgId, "ai"))) {
    return NextResponse.json(
      {
        error: "AI Copilot requires an upgrade.",
        upgradeTo: upgradePlanFor("ai"),
      },
      { status: 503 },
    );
  }
  const rl = rateLimit(`ai-generate:${user.id}`, 4, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Rate limit — try again shortly.", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  const a = await getAssessmentForOrg(id, orgId);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const groups = groupByControl(a);
  const openGroups = groups.filter((g) =>
    g.items.some(
      (i) =>
        i.applicable &&
        (i.status === "not_implemented" || i.status === "partial"),
    ),
  );
  const codeToId = new Map(groups.map((g) => [g.control.code, g.control.id]));

  // Grounded gap list (facts from DB only), capped to bound tokens.
  const gaps = openGroups
    .sort((x, y) => y.control.riskWeight - x.control.riskWeight)
    .slice(0, 14)
    .map((g) => ({
      code: g.control.code,
      title: g.control.title,
      category: g.control.category,
      reference: g.control.mappings[0]?.reference ?? null,
      penalty: g.control.mappings[0]?.penaltyExposure ?? null,
      status: g.items.some((i) => i.status === "partial")
        ? "partial"
        : "not_implemented",
      riskWeight: g.control.riskWeight,
      owner: g.control.owner,
    }));

  const enrichment = aiEnabled
    ? await enrichAssessment({
        company: a.companyProfile.name,
        role: a.classification?.role ?? "data_fiduciary",
        readiness: a.readinessScore,
        gaps,
      })
    : null;

  let mode: "hybrid" | "rule";
  let itemsEnriched = 0;

  if (enrichment) {
    mode = "hybrid";
    for (const it of enrichment.items) {
      const controlId = codeToId.get(it.code);
      if (!controlId) continue; // ignore codes we didn't send (anti-hallucination)
      const r = await prisma.assessmentItem.updateMany({
        where: { assessmentId: id, universalControlId: controlId },
        data: {
          guidance: it.guidance,
          recommendation: it.recommendation,
          priority: it.priority,
          effortLevel: it.effortLevel,
          timelineDays: it.timelineDays,
          ownerRole: it.ownerRole,
          aiGenerated: true,
        },
      });
      itemsEnriched += r.count;
    }
    await prisma.assessment.update({
      where: { id },
      data: {
        executiveSummary: enrichment.executiveSummary,
        roadmap: enrichment.roadmap as unknown as Prisma.InputJsonValue,
      },
    });
  } else {
    // Rule-based fallback: derive recommendation + priority from the rule engine.
    mode = "rule";
    const plan = await getActionPlan(id);
    const byControl = new Map(plan.map((e) => [e.controlId, e]));
    for (const g of openGroups) {
      const e = byControl.get(g.control.id);
      const r = await prisma.assessmentItem.updateMany({
        where: { assessmentId: id, universalControlId: g.control.id },
        data: {
          recommendation: `Implement ${g.control.title}`,
          priority: e?.priority ?? "med",
          ownerRole: g.control.owner ?? null,
          aiGenerated: false,
        },
      });
      itemsEnriched += r.count;
    }
    await prisma.assessment.update({
      where: { id },
      data: {
        executiveSummary: `${a.companyProfile.name}: ${a.readinessScore}% DPDP readiness with ${openGroups.length} control gaps open. Prioritise the highest-risk gaps in the action plan. (Rule-based summary — enable AI for a tailored narrative.)`,
        roadmap: Prisma.DbNull,
      },
    });
  }

  await writeAudit(user.id, "compliance.generate", id, {
    orgId,
    mode,
    itemsEnriched,
  });
  return NextResponse.json({
    mode,
    itemsEnriched,
    hasSummary: true,
    hasRoadmap: Boolean(enrichment?.roadmap?.length),
  });
}
