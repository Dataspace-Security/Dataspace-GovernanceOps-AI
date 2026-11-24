import { requireRoleOrNull } from "@/lib/session";
import type { SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { finalizeExpiredTrial, getOrgPlan } from "@/lib/billing";
import { trialFinalizationOutcome } from "@/lib/billing-trial-finalize";
import { getTrialInfo } from "@/lib/trial";
import { buildInvoiceNumber } from "@/lib/invoices";
import { writeAudit } from "@/lib/audit";
import { Section } from "@/components/ui";
import { BillingPortal } from "./BillingPortal";

export const dynamic = "force-dynamic";

const PLAN_ORDER = ["starter", "professional", "enterprise"] as const;

export default async function BillingPage() {
  const user = await requireRoleOrNull("ADMIN");
  if (!user) {
    return (
      <Section>
        <div className="mx-auto max-w-4xl px-4 py-12">
          <p className="text-muted-foreground text-center">
            Billing is available to organization administrators.
          </p>
        </div>
      </Section>
    );
  }

  const orgId = user.orgId;

  // ── Plans (load first — needed for pendingPlanName resolution) ─────────────
  let plans: {
    key: string;
    name: string;
    priceMonthly: number;
    priceAnnual: number;
    seatLimit: number;
    features: Record<string, unknown>;
  }[] = [];
  let planKeyToName: Record<string, string> = {};
  try {
    const allPlans = await prisma.plan.findMany({
      orderBy: { priceMonthly: "asc" },
    });
    plans = allPlans
      .filter((p) => p.key !== "free")
      .sort((a, b) => {
        const ai = PLAN_ORDER.indexOf(a.key as (typeof PLAN_ORDER)[number]);
        const bi = PLAN_ORDER.indexOf(b.key as (typeof PLAN_ORDER)[number]);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })
      .map((p) => ({
        key: p.key,
        name: p.name,
        priceMonthly: p.priceMonthly,
        priceAnnual: p.priceAnnual,
        seatLimit: p.seatLimit,
        features: p.features as Record<string, unknown>,
      }));
    planKeyToName = Object.fromEntries(allPlans.map((p) => [p.key, p.name]));
  } catch {
    plans = [];
  }

  // ── Current plan ────────────────────────────────────────────────────────────
  let current: {
    key: string;
    name: string;
    status: string;
    billingCycle: string | null;
    seatLimit: number;
    seats: number;
    currentPeriodEnd: string | null;
    features: Record<string, unknown>;
    pendingPlanKey: string | null;
    pendingPlanName: string | null;
    provider: string | null;
    cashfreeAutopay: boolean;
    cashfreeSubscriptionId: string | null;
    mandateRef: string | null;
    nextRenewal: { at: string; amountPaise: number } | null;
    lapsed: { planKey: string; planName: string; endedAt: string } | null;
  } | null = null;

  if (orgId) {
    try {
      // Self-heal if the trial-expiry cron was missed. A paid plan purchased
      // during trial remains in pendingPlanKey until the trial ends; once that
      // date has passed it is the effective subscription and must be activated
      // before rendering Current plan.
      const staleTrial = await prisma.subscription.findUnique({
        where: { orgId },
        select: {
          id: true,
          status: true,
          trialEndsAt: true,
          pendingPlanKey: true,
          cashfreeSubscriptionId: true,
        },
      });
      if (
        staleTrial?.status === "trialing" &&
        staleTrial.trialEndsAt &&
        staleTrial.trialEndsAt.getTime() <= new Date().getTime()
      ) {
        await finalizeExpiredTrial(orgId);
        // Classify by the actual outcome: a pending paid plan activates only
        // with a matching Autopay mandate; otherwise the trial simply expires
        // to Free (API-01).
        const staleOutcome = trialFinalizationOutcome({
          pendingPlanKey: staleTrial.pendingPlanKey,
          cashfreeSubscriptionId: staleTrial.cashfreeSubscriptionId,
        });
        await writeAudit(
          user.id,
          staleOutcome.activate
            ? "billing.trial_ended_plan_activated"
            : "billing.trial_expired",
          orgId,
          {
            subscriptionId: staleTrial.id,
            pendingPlanKey: staleTrial.pendingPlanKey,
            source: "billing_page_reconciliation",
          },
        );
      }

      const plan = await getOrgPlan(orgId);
      const rawSub = await prisma.subscription.findUnique({
        where: { orgId },
        select: {
          pendingPlanKey: true as const,
          provider: true,
          cashfreeSubscriptionId: true,
          cashfreeCfSubscriptionId: true,
          planKey: true,
          status: true,
          billingCycle: true,
          currentPeriodEnd: true,
          plan: {
            select: { name: true, priceMonthly: true, priceAnnual: true },
          },
        },
      });
      const pendingPlanKey = rawSub?.pendingPlanKey ?? null;
      // A paid plan whose period ended without a renewal: the effective plan is
      // Free, but the page should say what ended and offer to continue.
      const now = new Date();
      const lapsed =
        plan.key === "free" &&
        rawSub &&
        rawSub.planKey !== "free" &&
        rawSub.status !== "trialing" &&
        rawSub.currentPeriodEnd &&
        rawSub.currentPeriodEnd.getTime() <= now.getTime()
          ? {
              planKey: rawSub.planKey,
              planName: rawSub.plan.name,
              endedAt: rawSub.currentPeriodEnd.toISOString().slice(0, 10),
            }
          : null;
      // Next Autopay debit = current period end at the plan's cycle price,
      // only while the mandate is live.
      const renewalCycle =
        rawSub?.billingCycle === "annual" ? "annual" : "monthly";
      const nextRenewal =
        plan.key !== "free" &&
        plan.status === "active" &&
        rawSub?.cashfreeSubscriptionId &&
        plan.currentPeriodEnd
          ? {
              at: plan.currentPeriodEnd.toISOString().slice(0, 10),
              amountPaise:
                renewalCycle === "annual"
                  ? (rawSub.plan.priceAnnual ?? 0)
                  : (rawSub.plan.priceMonthly ?? 0),
            }
          : null;
      current = {
        lapsed,
        nextRenewal,
        mandateRef: rawSub?.cashfreeSubscriptionId
          ? rawSub.cashfreeSubscriptionId.slice(-12)
          : null,
        key: plan.key,
        name: plan.name,
        status: plan.status,
        billingCycle: plan.billingCycle,
        seatLimit: plan.seatLimit,
        seats: plan.seats,
        currentPeriodEnd: plan.currentPeriodEnd
          ? plan.currentPeriodEnd.toISOString().slice(0, 10)
          : null,
        features: plan.features,
        pendingPlanKey,
        pendingPlanName: pendingPlanKey
          ? (planKeyToName[pendingPlanKey] ?? null)
          : null,
        provider:
          rawSub?.provider ?? (plan.status === "free" ? null : "cashfree"),
        cashfreeAutopay: Boolean(
          rawSub?.cashfreeSubscriptionId || rawSub?.cashfreeCfSubscriptionId,
        ),
        cashfreeSubscriptionId: rawSub?.cashfreeSubscriptionId ?? null,
      };
    } catch {
      // No subscription yet
    }
  }

  // ── Trial info ──────────────────────────────────────────────────────────────
  let trialInfo = {
    isTrialing: false,
    daysRemaining: null as number | null,
    expired: false,
    endsAt: null as string | null,
  };
  if (orgId) {
    try {
      // getOrgPlan also clamps oversized (legacy 15-day) trials to 7 days.
      const plan = await getOrgPlan(orgId);
      const rawSub = await prisma.subscription.findUnique({
        where: { orgId },
        select: { status: true, trialEndsAt: true, planKey: true },
      });
      if (rawSub) {
        trialInfo = getTrialInfo({
          status:
            plan.status === "free"
              ? "active"
              : (rawSub.status as SubscriptionStatus),
          trialEndsAt: plan.trialEndsAt ?? rawSub.trialEndsAt,
          planKey: plan.key,
        });
      }
    } catch {
      // Non-critical
    }
  }

  // ── Invoices ────────────────────────────────────────────────────────────────
  let invoices: {
    id: string;
    invoiceNumber: string;
    status: string;
    amountPaise: number;
    periodStart: string | null;
    periodEnd: string | null;
    paidAt: string | null;
    createdAt: string;
    planName: string;
  }[] = [];

  if (orgId) {
    try {
      const invoiceRows = await prisma.invoice.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
      });
      invoices = invoiceRows.map((inv) => ({
        id: inv.id,
        invoiceNumber: buildInvoiceNumber(inv.id, inv.createdAt),
        status: inv.status,
        amountPaise: inv.amountPaise,
        periodStart: inv.periodStart.toISOString().slice(0, 10),
        periodEnd: inv.periodEnd.toISOString().slice(0, 10),
        paidAt: inv.paidAt?.toISOString().slice(0, 10) ?? null,
        createdAt: inv.createdAt.toISOString().slice(0, 10),
        planName: planKeyToName[inv.planKey] ?? inv.planKey ?? "—",
      }));
    } catch (err) {
      console.error("[billing/page] invoice query failed", err);
    }
  }

  return (
    <Section>
      <BillingPortal
        current={current}
        plans={plans}
        trialInfo={trialInfo}
        invoices={invoices}
      />
    </Section>
  );
}
