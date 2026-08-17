/**
 * Framework Product Catalog (Sprint 40). Conversion-oriented product metadata
 * for each framework SKU. `planGranted` frameworks (DPDP) ship with the base
 * plan and aren't sold à la carte; the rest are purchasable. Pure data — usable
 * from server and client.
 *
 * SEBI counts reflect the authored CSCRF catalog (S40-1): 90 native standards.
 */

export type FrameworkProduct = {
  key: string;
  name: string;
  description: string;
  whoMustComply: string[];
  controls: number;
  effortDays: number;
  readinessDays: number;
  priceInr: number; // per year
  trialDays: number;
  planGranted?: boolean; // included in base plan → not sold individually
};

export const FRAMEWORK_PRODUCTS: FrameworkProduct[] = [
  {
    key: "dpdp",
    name: "DPDP Act 2023",
    description:
      "India's Digital Personal Data Protection Act — consent, data-principal rights, breach notification, and data-fiduciary obligations.",
    whoMustComply: ["Any business processing personal data of Indians"],
    controls: 54,
    effortDays: 30,
    readinessDays: 60,
    priceInr: 0,
    trialDays: 0,
    planGranted: true,
  },
  {
    key: "sebi_cscrf",
    name: "SEBI CSCRF",
    description:
      "SEBI Cyber Security & Cyber Resilience Framework — graded obligations, CCI scoring, VAPT, cyber audit and CERT-In reporting for regulated entities.",
    whoMustComply: [
      "Stock Brokers",
      "Depositories",
      "Market Infrastructure Institutions",
      "AMCs / Mutual Funds",
    ],
    controls: 90,
    effortDays: 90,
    readinessDays: 120,
    priceInr: 120000,
    trialDays: 14,
  },
  {
    key: "iso_27001",
    name: "ISO/IEC 27001:2022",
    description:
      "The international standard for an Information Security Management System (ISMS) — management-system clauses 4–10 and 93 Annex A controls, with a Statement of Applicability, risk treatment and a Stage 1 → Stage 2 → surveillance certification lifecycle.",
    whoMustComply: [
      "SaaS & IT/ITES companies",
      "Any organisation pursuing ISO 27001 certification",
      "Vendors required to be certified by enterprise customers",
    ],
    controls: 93,
    effortDays: 110,
    readinessDays: 120,
    priceInr: 150000,
    trialDays: 14,
  },
];

export function getFrameworkProduct(key: string): FrameworkProduct | undefined {
  return FRAMEWORK_PRODUCTS.find((p) => p.key === key);
}

/** Products that can be bought individually (excludes plan-granted frameworks). */
export function purchasableProducts(): FrameworkProduct[] {
  return FRAMEWORK_PRODUCTS.filter((p) => !p.planGranted);
}

/** Formatted annual price, e.g. ₹1,20,000/year (Indian grouping). */
export function formatPriceInr(priceInr: number): string {
  if (priceInr <= 0) return "Included";
  return `₹${priceInr.toLocaleString("en-IN")}/year`;
}

/**
 * The workspace an owned framework opens into. DPDP uses the core compliance
 * workspace (Mission Control); SEBI CSCRF has its own dedicated workspace; the
 * remaining (crosswalk) frameworks open the Controls Center scoped to that
 * framework via the `framework` query param.
 */
export function frameworkWorkspacePath(key: string): string {
  switch (key) {
    case "dpdp":
      return "/dashboard";
    case "sebi_cscrf":
      return "/sebi";
    case "iso_27001":
      return "/iso";
    default:
      return `/controls?framework=${encodeURIComponent(key)}`;
  }
}
