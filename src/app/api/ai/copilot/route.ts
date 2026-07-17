import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { rateLimit } from "@/lib/rateLimit";
import { aiEnabled, copilotAnswer } from "@/lib/ai";
import { getOrgAiContext } from "@/lib/compliance/orgContext";
import { getSebiAiContext } from "@/lib/sebi/ai-context";
import { sanitizeAiInput } from "@/lib/ai-guard";

const schema = z.object({
  message: z.string().min(1).max(2000),
  framework: z.enum(["dpdp", "sebi_cscrf"]).optional(),
});

/**
 * Grounded copilot. DPDP mode is gated `feature:dpoCopilot` (Enterprise); SEBI
 * mode is gated on the `sebi_cscrf` framework entitlement. Rule fallback either way.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const cleanedMessage = sanitizeAiInput(parsed.data.message);
  if (!cleanedMessage) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const framework = parsed.data.framework ?? "dpdp";

  if (framework === "sebi_cscrf") {
    if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
      return NextResponse.json(
        { error: "SEBI CSCRF is not part of your plan." },
        { status: 403 },
      );
    }
  } else if (!(await hasPlanFeature(orgId, "dpoCopilot"))) {
    return NextResponse.json(
      {
        error: "DPO Copilot requires an upgrade.",
        upgradeTo: upgradePlanFor("dpoCopilot"),
      },
      { status: 503 },
    );
  }

  const rl = rateLimit(`ai-copilot:${user.id}`, 20, 60_000);
  if (!rl.ok)
    return NextResponse.json({ error: "Rate limit." }, { status: 429 });

  const ctx =
    framework === "sebi_cscrf"
      ? await getSebiAiContext(orgId)
      : await getOrgAiContext(orgId);
  let answer: string | null = null;
  if (aiEnabled)
    answer = await copilotAnswer(cleanedMessage, ctx, framework);

  if (!answer) {
    const subject =
      framework === "sebi_cscrf"
        ? `${ctx.company} (${ctx.role}) is at ${ctx.readiness}% CSCRF readiness`
        : `${ctx.company} is a ${ctx.role} at ${ctx.readiness}% readiness`;
    answer = `Based on your latest assessment, ${subject}. ${
      ctx.topGaps.length
        ? `The most urgent open areas are: ${ctx.topGaps.slice(0, 3).join(", ")}. Work these in the action plan.`
        : "No open gaps detected."
    } (Enable AI for a tailored answer — this is a rule-based reply.)`;
    return NextResponse.json({ answer, mode: "rule" });
  }
  return NextResponse.json({ answer, mode: "hybrid" });
}
