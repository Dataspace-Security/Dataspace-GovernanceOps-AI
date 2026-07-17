// SaaS plans + the four scoping catalogs used by the profiling wizard (Sprint 2)
// and the rule engine. Catalogs are reference lists; they seed as Json on a
// single Framework-agnostic record set the app can read.

// PlanKey is a Prisma enum defined in schema.prisma but not exported by the
// generated client when not referenced in a model field. Use inline type.

export type PlanSeed = {
  key: "free" | "starter" | "professional" | "enterprise" | "consultant";
  name: string;
  priceMonthly: number; // paise
  priceAnnual: number; // paise
  seatLimit: number;
  features: Record<string, unknown>;
};

// Annual = 10 months (2 months free) where priced.
export const PLANS: PlanSeed[] = [
  {
    key: "free",
    name: "Free",
    priceMonthly: 0,
    priceAnnual: 0,
    seatLimit: 2,
    features: {
      assessments: 1,
      frameworks: ["dpdp"],
      ai: false,
      governance: false,
      reports: ["watermarked"],
      consultant: false,
    },
  },
  {
    key: "starter",
    name: "Starter",
    priceMonthly: 499900,
    priceAnnual: 4999000,
    seatLimit: 10,
    features: {
      assessments: "unlimited",
      frameworks: ["dpdp"],
      ai: false,
      governance: false,
      reports: ["pdf", "xlsx"],
      consultant: false,
    },
  },
  {
    key: "professional",
    name: "Professional",
    priceMonthly: 1499900,
    priceAnnual: 14999000,
    seatLimit: 50,
    features: {
      assessments: "unlimited",
      // SEBI CSCRF is a separate product — sold a-la-carte via FrameworkEntitlement, never bundled with a DPDP plan.
      frameworks: ["dpdp"],
      frameworkAddOns: true,
      ai: true,
      governance: true,
      reports: ["pdf", "xlsx", "docx"],
      consultant: false,
    },
  },
  {
    key: "enterprise",
    name: "Enterprise",
    priceMonthly: 0, // custom / sales-led
    priceAnnual: 0,
    seatLimit: 1000,
    features: {
      assessments: "unlimited",
      // SEBI CSCRF is a separate product — sold a-la-carte via FrameworkEntitlement, never bundled with a DPDP plan.
      frameworks: ["dpdp"],
      frameworkAddOns: true,
      ai: true,
      governance: true,
      approvals: true,
      dpoCopilot: true,
      monitoring: true,
      sso: true,
      branding: true,
      // Multi-entity / Group add-on (Option B): a brand HQ DPO oversees up to N
      // franchise sub-tenant orgs from the Group cockpit. Metered like maxClients.
      managedEntities: 250,
      reports: ["pdf", "xlsx", "docx"],
      consultant: false,
    },
  },
  {
    key: "consultant",
    name: "Consultant / Partner",
    priceMonthly: 0, // custom / sales-led
    priceAnnual: 0,
    seatLimit: 1000,
    features: {
      assessments: "unlimited",
      // SEBI CSCRF is a separate product — sold a-la-carte via FrameworkEntitlement, never bundled with a DPDP plan.
      frameworks: ["dpdp"],
      frameworkAddOns: true,
      ai: true,
      governance: true,
      approvals: true,
      // Partner tier is a superset of Enterprise — include every Enterprise
      // capability so it sits at the top of the free ⊂ … ⊂ consultant chain.
      dpoCopilot: true,
      monitoring: true,
      sso: true,
      branding: true,
      whiteLabel: true,
      multiClient: true,
      reports: ["pdf", "xlsx", "docx"],
      consultant: true,
    },
  },
];

// ── Scoping catalogs (4) ─────────────────────────────────────
export const DEPARTMENTS = [
  "Human Resources",
  "Sales",
  "Marketing",
  "Finance & Accounts",
  "Customer Support",
  "Information Technology",
  "Operations",
  "Legal & Compliance",
  "Procurement",
  "Product & Engineering",
];

export const DATA_CATEGORIES = [
  "Contact details",
  "Identity documents (PAN, Aadhaar)",
  "Financial information",
  "Health data",
  "Biometric data",
  "Children's data",
  "Employee records",
  "Location data",
  "Behavioural / usage data",
  "Communications content",
];

export const PROCESSING_ACTIVITIES = [
  "Customer onboarding / KYC",
  "Payment processing",
  "Marketing & communications",
  "Payroll & HR administration",
  "Recruitment",
  "Analytics & profiling",
  "Customer support",
  "Order fulfilment & logistics",
  "Fraud detection & prevention",
  "Vendor & partner management",
];

export const THIRD_PARTY_TYPES = [
  "Cloud hosting provider",
  "Payment gateway",
  "KYC / verification provider",
  "Marketing / email platform",
  "Analytics provider",
  "Payroll / HR SaaS",
  "CRM provider",
  "Outsourced call centre",
  "Logistics / courier",
  "IT support / managed services",
];

export type CatalogSeed = { key: string; label: string; items: string[] };

export const CATALOGS: CatalogSeed[] = [
  { key: "departments", label: "Departments", items: DEPARTMENTS },
  { key: "data_categories", label: "Data categories", items: DATA_CATEGORIES },
  {
    key: "processing_activities",
    label: "Processing activities",
    items: PROCESSING_ACTIVITIES,
  },
  {
    key: "third_party_types",
    label: "Third-party types",
    items: THIRD_PARTY_TYPES,
  },
];
