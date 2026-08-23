import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan, type PlanFeatures } from "@/lib/billing";
import { getTrialInfo } from "@/lib/trial";
import { getActiveProvider, getAvailableProviders } from "@/lib/payments";
import { getOrgPaymentHistory } from "@/lib/payments/payment-history";
import { Section } from "@/components/ui";
import { BillingPortal } from "./BillingPortal";

export const dynamic = "force-dynamic";

const PLAN_ORDER = ["enterprise", "starter", "professional"] as const;

export default async function BillingPage() {
  const user = await requireRole("ADMIN");
  const orgId = user.orgId;

  const current = orgId ? await getOrgPlan(orgId) : null;
  const plans = await prisma.plan.findMany({
    orderBy: { priceMonthly: "asc" },
  });

  const rawSub = orgId
    ? await prisma.subscription.findUnique({
        where: { orgId },
        include: { plan: true },
      })
    : null;
  const trialInfo = rawSub
    ? getTrialInfo(rawSub)
    : { isTrialing: false, daysRemaining: null, expired: false };

  const providers = getAvailableProviders().map((p) => ({
    key: p.key,
    label: p.label,
    enabled: p.enabled,
  }));
  const activeProvider = getActiveProvider();

  const paymentHistory = orgId ? await getOrgPaymentHistory(orgId) : [];

  const paidPlans = plans
    .filter((p) => p.key !== "free" && (p.key as string) !== "consultant")
    .sort((a, b) => {
      const ai = PLAN_ORDER.indexOf(a.key as (typeof PLAN_ORDER)[number]);
      const bi = PLAN_ORDER.indexOf(b.key as (typeof PLAN_ORDER)[number]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

  const planNames = Object.fromEntries(plans.map((p) => [p.key, p.name]));

  return (
    <Section>
      <BillingPortal
        current={
          current
            ? {
                key: current.key,
                name: current.name,
                status: current.status,
                billingCycle: current.billingCycle,
                seatLimit: current.seatLimit,
                seats: current.seats,
                currentPeriodEnd: current.currentPeriodEnd
                  ? current.currentPeriodEnd.toISOString().slice(0, 10)
                  : null,
                features: current.features,
              }
            : null
        }
        plans={paidPlans.map((p) => ({
          key: p.key,
          name: p.name,
          priceMonthly: p.priceMonthly,
          priceAnnual: p.priceAnnual,
          seatLimit: p.seatLimit,
          features: p.features as PlanFeatures,
        }))}
        providers={providers}
        activeProvider={activeProvider}
        trialInfo={trialInfo}
        paymentHistory={paymentHistory.map((p) => ({
          ...p,
          planName: (p.planKey && planNames[p.planKey]) || p.planKey || "—",
        }))}
      />
    </Section>
  );
}
