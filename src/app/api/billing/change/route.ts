import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, ForbiddenError } from "@/lib/session";
import {
  classifyPlanChange,
  planChangeBlockedReason,
} from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
});

/**
 * POST /api/billing/change
 *
 * Behavior:
 * - Upgrades: rejected — must go through /api/billing/subscribe (payment required).
 * - Downgrades: SCHEDULED — no charge. The plan changes at currentPeriodEnd.
 *   The user keeps the current paid features until that date.
 * - Cancelling a scheduled downgrade (same plan): clears pendingPlanKey.
 */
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

  const now = new Date();
  if (
    current.status === "trialing" &&
    current.trialEndsAt &&
    current.trialEndsAt.getTime() > now.getTime()
  ) {
    return NextResponse.json(
      {
        error:
          "During your free trial, choose a plan above to purchase. Downgrades apply only after you have a paid subscription.",
      },
      { status: 422 },
    );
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

  const changeKind = classifyPlanChange(currentPlanKey, parsed.data.planKey);
  if (changeKind === "upgrade") {
    return NextResponse.json(
      {
        error:
          "Upgrades require payment. Use the plan selection above to complete checkout.",
      },
      { status: 422 },
    );
  }

  // Downgrade (or no-op same-plan request): schedule the change for the
  // next billing cycle. If user clicks the same current plan again, clear
  // any pending downgrade. No charge ever.
  if (currentPlanKey === parsed.data.planKey) {
    await prisma.subscription.update({
      where: { id: current.id },
      data: { pendingPlanKey: null },
    });
    return NextResponse.json({
      scheduled: false,
      planKey: currentPlanKey,
      message: "Plan unchanged.",
    });
  }

  await prisma.subscription.update({
    where: { id: current.id },
    data: { pendingPlanKey: parsed.data.planKey },
  });

  await writeAudit(user.id, "billing.downgrade.scheduled", user.orgId, {
    from: currentPlanKey,
    to: parsed.data.planKey,
    effectiveAt: current.currentPeriodEnd,
  });

  return NextResponse.json({
    scheduled: true,
    planKey: parsed.data.planKey,
    effectiveAt: current.currentPeriodEnd,
  });
}

/**
 * DELETE /api/billing/change — cancel a pending downgrade.
 */
export async function DELETE(req: Request) {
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
  const current = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
  });
  if (!current || !current.pendingPlanKey) {
    return NextResponse.json({ ok: true });
  }
  await prisma.subscription.update({
    where: { id: current.id },
    data: { pendingPlanKey: null },
  });
  await writeAudit(user.id, "billing.downgrade.cancelled", user.orgId, {
    cancelled: current.pendingPlanKey,
  });
  return NextResponse.json({ ok: true });
}