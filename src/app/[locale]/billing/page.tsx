import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPlan, type PlanFeatures } from "@/lib/billing";
import { getAvailableProviders, getActiveProvider } from "@/lib/payments";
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

  const providers = getAvailableProviders().map((p) => ({
    key: p.key as "razorpay" | "cashfree" | "phonepe",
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
        plans={plans.map((p) => ({
          key: p.key,
          name: p.name,
          priceMonthly: p.priceMonthly,
          priceAnnual: p.priceAnnual,
          seatLimit: p.seatLimit,
          features: p.features as PlanFeatures,
        }))}
        providers={providers}
        activeProvider={activeProvider}
      />
    </Section>
  );
}
