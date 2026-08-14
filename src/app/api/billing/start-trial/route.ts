import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { writeAudit } from "@/lib/audit";

/**
 * POST /api/billing/start-trial
 *
 * Start a 15-day trial of the Professional plan for the current org.
 * Idempotent: if the org is already trialing, returns the existing trial info.
 * Only available when the org is on the Free plan (not already paying/trialing).
 */
export async function POST() {
  const user = await requireRole("ADMIN");
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const sub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
    include: { plan: true },
  });

  if (!sub) {
    return NextResponse.json({ error: "No subscription found" }, { status: 404 });
  }

  // Already trialing — return current state (idempotent).
  if (sub.status === "trialing" && sub.trialEndsAt) {
    return NextResponse.json({
      ok: true,
      alreadyTrialing: true,
      planKey: sub.planKey,
      trialEndsAt: sub.trialEndsAt.toISOString(),
    });
  }

  // Already on a paid plan (not free) — don't allow trial.
  if (sub.planKey !== "free") {
    return NextResponse.json(
      { error: "Already on an active plan" },
      { status: 400 },
    );
  }

  // Switch to professional trial for 15 days.
  const now = new Date();
  const trialEndsAt = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);

  await prisma.subscription.update({
    where: { orgId: user.orgId },
    data: {
      planKey: "professional",
      status: "trialing",
      billingCycle: "monthly",
      currentPeriodEnd: trialEndsAt,
      trialEndsAt,
    },
  });

  await writeAudit(user.id, "billing.trial_started", user.orgId, {
    planKey: "professional",
    trialEndsAt: trialEndsAt.toISOString(),
  });

  return NextResponse.json({
    ok: true,
    planKey: "professional",
    trialEndsAt: trialEndsAt.toISOString(),
  });
}
