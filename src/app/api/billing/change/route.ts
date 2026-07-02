import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/session";
import { activateSubscription, getOrgPlan } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  planKey: z.enum([
    "free",
    "starter",
    "professional",
    "enterprise",
    "consultant",
  ]),
});

/** Upgrade / downgrade the org's plan (keeps the current billing cycle). */
export async function POST(req: Request) {
  const user = await requireRole("ADMIN");
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const current = await getOrgPlan(user.orgId);
  const cycle = (current.billingCycle as "monthly" | "annual") ?? "monthly";
  const sub = await activateSubscription(
    user.orgId,
    parsed.data.planKey,
    cycle,
  );
  await writeAudit(user.id, "billing.change", user.orgId, {
    from: current.key,
    to: parsed.data.planKey,
  });
  return NextResponse.json({
    subscriptionId: sub.id,
    planKey: parsed.data.planKey,
  });
}
