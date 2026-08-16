import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan, type PlanFeatures } from "@/lib/billing";
import { getTrialInfo } from "@/lib/trial";
import { getActiveProvider, getAvailableProviders } from "@/lib/payments";
import { Section } from "@/components/ui";
import { BillingPortal } from "./BillingPortal";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const user = await requireRole("ADMIN");
  const orgId = user.orgId;

  const current = orgId ? await getOrgPlan(orgId) : null;
  const plans = await prisma.plan.findMany({
    orderBy: { priceMonthly: "asc" },
  });

  // Raw subscription for trial detection — getOrgPlan falls back to Free once
  // the trial grant is inactive, which would hide "trial expired" state.
  const rawSub = orgId
    ? await prisma.subscription.findUnique({ where: { orgId } })
    : null;
  const trialInfo = rawSub
    ? getTrialInfo(rawSub)
    : { isTrialing: false, daysRemaining: null, expired: false };

  // Compute provider availability on the server (has access to env vars).
  const providers = getAvailableProviders().map((p) => ({
    key: p.key,
    label: p.label,
    enabled: p.enabled,
  }));
  const activeProvider = getActiveProvider();

  return (
    <Section>
      <h1 className="text-3xl font-extrabold tracking-tight">Billing</h1>
      <p className="text-muted-foreground mt-2">
        Manage your subscription, plan and seats.
      </p>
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
        plans={plans.map((p: { key: string; name: string; priceMonthly: number; priceAnnual: number; seatLimit: number; features: string | Buffer | null }) => ({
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
      />
    </Section>
  );
}
