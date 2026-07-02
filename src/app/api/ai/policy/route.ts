import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { rateLimit } from "@/lib/rateLimit";
import { aiEnabled, generatePolicy } from "@/lib/ai";
import { getOrgAiContext } from "@/lib/compliance/orgContext";
import { getSebiAiContext } from "@/lib/sebi/ai-context";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  POLICY_TITLES,
  ruleTemplate,
  type PolicyType,
} from "@/content/policy-templates";
import {
  SEBI_POLICY_TITLES,
  sebiRuleTemplate,
  type SebiPolicyType,
} from "@/content/sebi-policy-templates";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  type: z.string().min(1),
  framework: z.enum(["dpdp", "sebi_cscrf"]).optional(),
});

/** List generated policies for the org. */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "ai"))) {
    return NextResponse.json(
      { error: "Upgrade required", upgradeTo: upgradePlanFor("ai") },
      { status: 503 },
    );
  }
  const policies = await prisma.generatedPolicy.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, createdAt: true },
  });
  return NextResponse.json({ policies });
}

/** Generate a policy (AI grounded; rule template fallback). */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasPlanFeature(orgId, "ai"))) {
    return NextResponse.json(
      {
        error: "AI Policy Generator requires an upgrade.",
        upgradeTo: upgradePlanFor("ai"),
      },
      { status: 503 },
    );
  }
  const rl = rateLimit(`ai-policy:${user.id}`, 6, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const framework = parsed.data.framework ?? "dpdp";

  // SEBI CSCRF documents are gated on the framework entitlement (in addition to
  // the AI plan feature above) and grounded in the org's SEBI posture.
  if (framework === "sebi_cscrf") {
    if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
      return NextResponse.json(
        { error: "SEBI CSCRF is not part of your plan." },
        { status: 403 },
      );
    }
    const type = parsed.data.type as SebiPolicyType;
    if (!(type in SEBI_POLICY_TITLES)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 422 });
    }
    const ctx = await getSebiAiContext(orgId);
    let content: string | null = null;
    let mode: "hybrid" | "rule" = "rule";
    if (aiEnabled) {
      content = await generatePolicy(
        {
          policyTitle: SEBI_POLICY_TITLES[type],
          company: ctx.company,
          role: ctx.role,
          topGaps: ctx.topGaps,
        },
        "sebi_cscrf",
      );
      if (content) mode = "hybrid";
    }
    if (!content) content = sebiRuleTemplate(type, ctx.company);
    const policy = await prisma.generatedPolicy.create({
      data: { orgId, type, content, format: "md" },
    });
    await writeAudit(user.id, "ai.policy.generate", policy.id, {
      type,
      mode,
      framework,
    });
    return NextResponse.json({ policyId: policy.id, type, mode, content });
  }

  const type = parsed.data.type as PolicyType;
  if (!(type in POLICY_TITLES)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const ctx = await getOrgAiContext(orgId);

  let content: string | null = null;
  let mode: "hybrid" | "rule" = "rule";
  if (aiEnabled) {
    content = await generatePolicy({
      policyTitle: POLICY_TITLES[type],
      company: ctx.company,
      role: ctx.role,
      topGaps: ctx.topGaps,
    });
    if (content) mode = "hybrid";
  }
  if (!content) content = ruleTemplate(type, ctx.company);

  const policy = await prisma.generatedPolicy.create({
    data: { orgId, type, content, format: "md" },
  });
  await writeAudit(user.id, "ai.policy.generate", policy.id, {
    type,
    mode,
    framework,
  });
  return NextResponse.json({ policyId: policy.id, type, mode, content });
}
