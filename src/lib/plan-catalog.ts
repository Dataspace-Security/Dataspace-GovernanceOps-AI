/**
 * Marketing mirror of the seeded subscription plans.
 *
 * The authoritative rows live in the `Plan` table (seeded from
 * `prisma/seed-data/catalogs.ts`); the pricing page reads them from the
 * database. This module exists so the public landing page can list the same
 * SKUs without a database round-trip. Keep prices in step with the seed —
 * annual is priced at 10 months, matching the seed's "2 months free".
 *
 * Pure data — safe to import from server and client components.
 */

export type PlanProduct = {
  key: "starter" | "professional" | "enterprise";
  name: string;
  /** Monthly list price in whole rupees; 0 means sales-led custom pricing. */
  priceMonthly: number;
  /** Annual list price in whole rupees; 0 means sales-led custom pricing. */
  priceAnnual: number;
  seatLimit: number;
  description: string;
  highlights: readonly string[];
};

export const PLAN_PRODUCTS: readonly PlanProduct[] = [
  {
    key: "starter",
    name: "Starter",
    priceMonthly: 7499,
    priceAnnual: 74990,
    seatLimit: 10,
    description:
      "For small teams getting their first DPDP programme off the ground.",
    highlights: [
      "Unlimited DPDP assessments",
      "PDF and Excel reports",
      "Up to 10 seats",
    ],
  },
  {
    key: "professional",
    name: "Professional",
    priceMonthly: 14999,
    priceAnnual: 149990,
    seatLimit: 50,
    description:
      "For compliance teams running a live programme with the AI consultant.",
    highlights: [
      "AI compliance consultant",
      "Governance registers and workflows",
      "Framework add-ons · up to 50 seats",
    ],
  },
  {
    key: "enterprise",
    name: "Enterprise",
    priceMonthly: 0,
    priceAnnual: 0,
    seatLimit: 1000,
    description:
      "For regulated groups needing approvals, SSO and a DPO copilot at scale.",
    highlights: [
      "Approvals, monitoring and DPO copilot",
      "SSO, SCIM and RBAC",
      "Up to 1,000 seats",
    ],
  },
];

/** `₹400/month` — or `Custom` for sales-led plans. */
export function formatPlanPrice(priceMonthly: number): string {
  if (priceMonthly <= 0) return "Custom";
  return `₹${priceMonthly.toLocaleString("en-IN")}`;
}
