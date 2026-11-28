import { NextResponse } from “next/server”;
import { prisma } from “@/lib/prisma”;
import { writeAudit } from “@/lib/audit”;
import { sendEmail, trialEndingSoonEmail, trialEndedEmail } from “@/lib/mail”;
import { TRIAL_DURATION_DAYS } from “@/lib/billing-constants”;
import { finalizeExpiredTrial } from “@/lib/billing”;
import { trialFinalizationOutcome } from “@/lib/billing-trial-finalize”;
import { cronIdempotent, cronMarkDone, cronMarkError } from “@/lib/cron-idempotent”;

/**
 * POST /api/cron/expire-trials
 *
 * OPS-04: guarded by cronIdempotent so a double-fire or replica restart
 * cannot run the handler twice for the same job window.
 *
 * 1) Email orgs whose trial ends within ~24 hours (once per trial).
 * 2) Expire past-due trials:
 *    - If a paid plan was purchased during trial (pendingPlanKey) → activate it.
 *    - Otherwise → Free plan + send “trial ended” email.
 *
 * Keep trialEndsAt after expiry so the UI can show “trial ended” and block
 * a second free trial. Guard with CRON_SECRET.
 */
export async function POST(req: Request) {
  const auth = req.headers.get(“authorization”);
  const secret = process.env.CRON_SECRET;
  if (!secret || !auth || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: “Unauthorized” }, { status: 401 });
  }

  const idem = await cronIdempotent(“expire-trials”);
  if (!idem.ok) {
    return NextResponse.json({ error: “already running” }, { status: 409 });
  }

  try {

  const now = new Date();
  const inOneDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  const billingUrl = `${appUrl}/en/billing`;

  let remindersSent = 0;
  let expiredCount = 0;
  let endedEmailsSent = 0;

  // ── 1. Ending-soon reminders (trialEndsAt within next 24h) ──────────────
  const endingSoon = await prisma.subscription.findMany({
    where: {
      status: "trialing",
      trialEndsAt: { gt: now, lte: inOneDay },
    },
    select: {
      id: true,
      orgId: true,
      trialEndsAt: true,
      org: { select: { name: true, billingEmail: true } },
    },
  });

  for (const sub of endingSoon) {
    const trialIso = sub.trialEndsAt!.toISOString();
    const already = await prisma.auditLog.findFirst({
      where: {
        action: "billing.trial_ending_reminder",
        target: sub.orgId,
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, meta: true },
    });
    const alreadyForThisTrial =
      already &&
      typeof already.meta === "object" &&
      already.meta !== null &&
      "trialEndsAt" in already.meta &&
      (already.meta as { trialEndsAt?: string }).trialEndsAt === trialIso;
    if (alreadyForThisTrial) continue;

    const to = await resolveOrgEmails(sub.orgId, sub.org.billingEmail);
    if (to.length === 0) continue;

    const daysLeft = Math.max(
      1,
      Math.ceil(
        (sub.trialEndsAt!.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
      ),
    );
    const { subject, html } = trialEndingSoonEmail(
      sub.org.name,
      Math.min(daysLeft, TRIAL_DURATION_DAYS),
      billingUrl,
    );
    try {
      await sendEmail({ to, subject, html });
      await writeAudit(null, "billing.trial_ending_reminder", sub.orgId, {
        subscriptionId: sub.id,
        trialEndsAt: trialIso,
        daysLeft,
      });
      remindersSent++;
    } catch (err) {
      console.error("[expire-trials] reminder email failed", sub.orgId, err);
    }
  }

  // ── 2. Expire past trials (or start a plan purchased during trial) ─────
  const expired = await prisma.subscription.findMany({
    where: {
      status: "trialing",
      trialEndsAt: { not: null, lte: now },
    },
    select: {
      id: true,
      orgId: true,
      planKey: true,
      pendingPlanKey: true,
      cashfreeSubscriptionId: true,
      trialEndsAt: true,
      org: { select: { name: true, billingEmail: true } },
    },
  });

  let activatedFromPurchase = 0;

  for (const sub of expired) {
    // A pending paid plan activates only if a matching Autopay mandate exists;
    // anything else (e.g. a downgrade scheduled during the trial) falls to
    // Free (API-01). Classify by the actual outcome, not just the pending key.
    const outcome = trialFinalizationOutcome({
      pendingPlanKey: sub.pendingPlanKey,
      cashfreeSubscriptionId: sub.cashfreeSubscriptionId,
    });
    const activatesPaidPlan = outcome.activate;

    await finalizeExpiredTrial(sub.orgId);

    await writeAudit(
      null,
      activatesPaidPlan
        ? "billing.trial_ended_plan_activated"
        : "billing.trial_expired",
      sub.orgId,
      {
        subscriptionId: sub.id,
        previousPlanKey: sub.planKey,
        pendingPlanKey: sub.pendingPlanKey,
        trialEndsAt: sub.trialEndsAt,
      },
    );

    if (activatesPaidPlan) {
      activatedFromPurchase++;
    } else {
      expiredCount++;
      const to = await resolveOrgEmails(sub.orgId, sub.org.billingEmail);
      if (to.length === 0) continue;
      const { subject, html } = trialEndedEmail(sub.org.name, billingUrl);
      try {
        await sendEmail({ to, subject, html });
        await writeAudit(null, "billing.trial_ended_email", sub.orgId, {
          subscriptionId: sub.id,
          trialEndsAt: sub.trialEndsAt?.toISOString() ?? null,
        });
        endedEmailsSent++;
      } catch (err) {
        console.error("[expire-trials] ended email failed", sub.orgId, err);
      }
    }
  }

  return NextResponse.json({
    remindersSent,
    expiredCount,
    activatedFromPurchase,
    endedEmailsSent,
    endingSoonCandidates: endingSoon.length,
    expiredCandidates: expired.length,
  });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("expire-trials");
    }
  }
}

async function resolveOrgEmails(
  orgId: string,
  billingEmail: string | null,
): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: {
      orgId,
      role: { in: ["ADMIN", "SUPER_ADMIN"] },
      email: { not: "" },
    },
    select: { email: true },
  });
  const set = new Set<string>();
  if (billingEmail?.includes("@")) set.add(billingEmail.trim());
  for (const a of admins) {
    if (a.email?.includes("@")) set.add(a.email.trim());
  }
  return [...set];
}
