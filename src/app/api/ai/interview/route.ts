import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { rateLimit } from "@/lib/rateLimit";
import { aiEnabled, interviewTurn } from "@/lib/ai";
import { sanitizeAiInput } from "@/lib/ai-guard";

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(40),
});

/**
 * One adaptive AI interview turn. Gated to `feature:ai`, rate-limited. When AI is
 * unavailable it responds with `disabled:true` so the UI steers the user to the
 * static form (the rule-based path always works).
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasPlanFeature(orgId, "ai"))) {
    return NextResponse.json(
      {
        error: "AI Interview requires an upgrade.",
        upgradeTo: upgradePlanFor("ai"),
      },
      { status: 503 },
    );
  }
  const rl = rateLimit(`ai-interview:${user.id}`, 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Slow down a moment.", retryAfter: rl.retryAfter },
      { status: 429 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  // Sanitise user messages before sending to LLM.
  const rejected = new Set<number>();
  const messages = parsed.data.messages.map((m, i) => {
    if (m.role === "user") {
      const cleaned = sanitizeAiInput(m.content);
      if (cleaned === null) {
        rejected.add(i);
        return m; // keep original — will be replaced below
      }
      return { ...m, content: cleaned };
    }
    return m;
  });

  if (rejected.size > 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }

  if (!aiEnabled) {
    return NextResponse.json({
      disabled: true,
      reply:
        "The AI interview isn't configured on this environment. Please use the form to set up your assessment.",
      done: false,
    });
  }

  const turn = await interviewTurn(messages);
  if (!turn) {
    return NextResponse.json({
      disabled: true,
      reply:
        "The AI interview is unavailable right now. Please use the form instead.",
      done: false,
    });
  }
  return NextResponse.json(turn);
}
