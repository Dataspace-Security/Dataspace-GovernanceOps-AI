import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, ForbiddenError } from "@/lib/session";
import {
  activateSubscription,
  classifyPlanChange,
  planChangeBlockedReason,
} from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
});

/** Upgrade / downgrade the org's plan (keeps the current billing cycle). */
export async function POST(req: Request) {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const current = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
    include: { plan: true },
  });
  if (!current) {
    return NextResponse.json({ error: "No subscription" }, { status: 400 });
  }

  const currentPlanKey = current.planKey;
  const blocked = planChangeBlockedReason(
    currentPlanKey,
    parsed.data.planKey,
    current.billingCycle,
  );
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 422 });
  }

  // Upgrades must go through the payment checkout flow
  // (/api/billing/subscribe) so the payer completes payment before
  // the higher-tier plan is activated. Downgrades are applied here
  // immediately and take effect at the next billing cycle.
  const changeKind = classifyPlanChange(currentPlanKey, parsed.data.planKey);
  if (changeKind === "upgrade") {
    return NextResponse.json(
      { error: "Upgrades require payment. Use the plan selection above to complete checkout." },
      { status: 422 },
    );
  }

  const cycle = (current.billingCycle as "monthly" | "annual") ?? "monthly";
  const sub = await activateSubscription(
    user.orgId,
    parsed.data.planKey,
    cycle,
  );
  // Clear stale trialEndsAt on manual plan change so the org doesn't keep
  // lingering trial status after selecting a paid plan.
  if (sub.trialEndsAt) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { trialEndsAt: null },
    });
  }
  await writeAudit(user.id, "billing.change", user.orgId, {
    from: currentPlanKey,
    to: parsed.data.planKey,
  });
  return NextResponse.json({
    subscriptionId: sub.id,
    planKey: parsed.data.planKey,
  });
}
