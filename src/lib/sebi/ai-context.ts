/**
 * Grounding context for the SEBI-mode AI Advisor (S44): the org's RE category,
 * CSCRF readiness and top open standard gaps, shaped as the shared CopilotContext
 * so the framework-parameterised copilot/policy generator can use it. Server
 * module (Prisma).
 */

import { prisma } from "@/lib/prisma";
import type { CopilotContext } from "@/lib/ai";
import { findLatestSebiAssessment, getSebiReadiness } from "./assessment";
import { getCategoryMeta, isReCategory } from "./profile";
import {
  SEBI_POLICY_TITLES,
  type SebiPolicyType,
} from "@/content/sebi-policy-templates";

export async function getSebiAiContext(orgId: string): Promise<CopilotContext> {
  const [org, profile] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.sebiProfile.findUnique({ where: { orgId } }),
  ]);
  const role =
    profile && isReCategory(profile.reCategory)
      ? getCategoryMeta(profile.reCategory).label
      : "SEBI Regulated Entity";

  let readiness = 0;
  let topGaps: string[] = [];
  const latest = await findLatestSebiAssessment(orgId);
  if (latest) {
    const [rd, items] = await Promise.all([
      getSebiReadiness(orgId),
      prisma.assessmentItem.findMany({
        where: {
          assessmentId: latest.id,
          applicable: true,
          status: { in: ["not_implemented", "partial"] },
        },
        select: { control: { select: { title: true, riskWeight: true } } },
      }),
    ]);
    readiness = rd?.readinessScore ?? 0;
    topGaps = [
      ...new Map(
        items
          .sort((a, b) => b.control.riskWeight - a.control.riskWeight)
          .map((i) => [i.control.title, i.control.title]),
      ).keys(),
    ].slice(0, 8);
  }

  const policyRows = await prisma.generatedPolicy.findMany({
    where: { orgId },
    select: { type: true },
  });
  const policies = policyRows
    .map((p) => SEBI_POLICY_TITLES[p.type as SebiPolicyType])
    .filter((t): t is string => Boolean(t));

  return {
    company: org?.name ?? "Your organisation",
    role,
    readiness,
    topGaps,
    policies,
  };
}
