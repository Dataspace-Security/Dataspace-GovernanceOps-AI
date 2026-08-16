import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { Eyebrow, Section } from "@/components/ui";
import { PricingTiers } from "./PricingTiers";
import type { PlanFeatures } from "@/lib/billing";

export const metadata: Metadata = { title: "Pricing" };
export const dynamic = "force-dynamic";

const FRAMEWORK_ADDONS = ["SEBI CSCRF", "CERT-In", "PCI DSS"];

export default async function PricingPage() {
  const user = await getCurrentUser();
  const plans = await prisma.plan.findMany({
    orderBy: { priceMonthly: "asc" },
    where: { key: { not: "free" } },
  });

  return (
    <Section>
      <div className="mx-auto mb-12 max-w-2xl text-center">
        <Eyebrow className="justify-center">SaaS subscription</Eyebrow>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          Simple, transparent pricing
        </h1>
        <p className="text-muted-foreground mt-4 text-lg">
          One platform to assess and remediate across frameworks. Start free —
          upgrade as you grow.
        </p>
      </div>

      <PricingTiers
        tiers={plans.map((p) => ({
          key: p.key,
          name: p.name,
          priceMonthly: p.priceMonthly,
          priceAnnual: p.priceAnnual,
          features: p.features as PlanFeatures,
        }))}
        isLoggedIn={Boolean(user)}
      />

      <p className="text-muted-foreground mt-10 text-center text-sm">
        Framework add-ons:{" "}
        <span className="font-semibold">{FRAMEWORK_ADDONS.join(" · ")}</span>
      </p>
    </Section>
  );
}
