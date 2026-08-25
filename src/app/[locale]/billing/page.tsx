import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan, type PlanFeatures } from "@/lib/billing";
import { getTrialInfo } from "@/lib/trial";
import { getOrgPaymentHistory } from "@/lib/payments/payment-history";
import { buildInvoiceNumber } from "@/lib/invoices";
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

  const paymentHistory = orgId ? await getOrgPaymentHistory(orgId) : [];

  const invoices = orgId
    ? await prisma.invoice.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
        include: {
          subscription: { include: { plan: true } },
        },
      })
    : [];

  const paidPlans = plans
    .filter((p) => p.key !== "free" && (p.key as string) !== "consultant")
    .sort((a, b) => {
      const ai = PLAN_ORDER.indexOf(a.key as (typeof PLAN_ORDER)[number]);
      const bi = PLAN_ORDER.indexOf(b.key as (typeof PLAN_ORDER)[number]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

  const planNames = Object.fromEntries(plans.map((p) => [p.key, p.name]));

  const invoiceRows = invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: buildInvoiceNumber(inv.id, inv.createdAt),
    status: inv.status,
    amountPaise: inv.amountPaise,
    periodStart: inv.periodStart.toISOString().slice(0, 10),
    periodEnd: inv.periodEnd.toISOString().slice(0, 10),
    paidAt: inv.paidAt?.toISOString().slice(0, 10) ?? null,
    createdAt: inv.createdAt.toISOString().slice(0, 10),
    planName:
      inv.subscription?.plan?.name ?? inv.planKey ?? "—",
  }));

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
        trialInfo={trialInfo}
        paymentHistory={paymentHistory.map((p) => ({
          ...p,
          planName: (p.planKey && planNames[p.planKey]) || p.planKey || "—",
        }))}
        invoices={invoiceRows}
      />
    </Section>
  );
}
