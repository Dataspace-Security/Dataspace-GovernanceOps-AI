import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import {
  TRIAL_DURATION_MS,
  TRIAL_DURATION_DAYS,
} from "@/lib/billing-constants";

/**
 * POST /api/billing/start-trial
 *
 * Start a 7-day trial of the Professional plan for the current org.
 * Idempotent: if the org is already trialing, returns the existing trial info.
 * Only available when the org is on Free and has never used a trial.
 */
export async function POST() {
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

  let sub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
    include: { plan: true },
  });

  // OAuth onboarding used to skip subscription creation — heal that here.
  if (!sub) {
    const freePlan = await prisma.plan.findUnique({ where: { key: "free" } });
    sub = await prisma.subscription.create({
      data: {
        orgId: user.orgId,
        planKey: "free",
        status: "active",
        billingCycle: "monthly",
        seatsUsed: freePlan?.seatLimit ?? 2,
      },
      include: { plan: true },
    });
  }

  const now = new Date();

  // Already trialing — return current state (idempotent).
  if (
    sub.status === "trialing" &&
    sub.trialEndsAt &&
    sub.trialEndsAt.getTime() > now.getTime()
  ) {
    return NextResponse.json({
      ok: true,
      alreadyTrialing: true,
      planKey: sub.planKey,
      trialEndsAt: sub.trialEndsAt.toISOString(),
      trialDays: TRIAL_DURATION_DAYS,
    });
  }

  // Trial already used (ended) — do not allow a second free trial.
  if (sub.trialEndsAt && sub.trialEndsAt.getTime() <= now.getTime()) {
    return NextResponse.json(
      {
        error:
          "Your free trial has ended. Please choose a paid plan to continue.",
      },
      { status: 400 },
    );
  }

  // Already on a paid plan (not free) — don't allow trial.
  if (sub.planKey !== "free") {
    return NextResponse.json(
      { error: "Already on an active plan" },
      { status: 400 },
    );
  }

  const trialEndsAt = new Date(now.getTime() + TRIAL_DURATION_MS);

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
    trialDays: TRIAL_DURATION_DAYS,
    trialEndsAt: trialEndsAt.toISOString(),
  });

  return NextResponse.json({
    ok: true,
    planKey: "professional",
    trialDays: TRIAL_DURATION_DAYS,
    trialEndsAt: trialEndsAt.toISOString(),
  });
}
