import { PrismaClient, type PlanKey } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  seedGovernanceOps,
  seedSebiCscrfStandalone,
  seedIso27001Standalone,
  seedRegUpdates,
  seedBenchmarks,
} from "./seed-governanceops";

// Accept --database-url from CLI (prisma.config.ts skips env var loading,
// so the migration script passes the production URL this way).
const dbUrl =
  process.argv.find((a) => a.startsWith("--database-url="))?.split("=")[1] ??
  process.env.DATABASE_URL;
const prisma = dbUrl
  ? new PrismaClient({ datasourceUrl: dbUrl })
  : new PrismaClient();

const CONSENT_PURPOSES = [
  {
    key: "essential",
    title: "Essential account data",
    description:
      "Your name and email, used to run your account and the compliance workspace. Required to use the service.",
    required: true,
    order: 0,
  },
  {
    key: "marketing",
    title: "Product & regulatory emails",
    description:
      "Occasional emails about new features and DPDP/SEBI updates. You can withdraw any time.",
    required: false,
    order: 1,
  },
  {
    key: "analytics",
    title: "Usage analytics",
    description:
      "Anonymised usage data that helps us improve the platform. Withdraw to opt out.",
    required: false,
    order: 2,
  },
  {
    key: "employer_report",
    title: "Share posture with my organisation",
    description:
      "Let your organisation's admin see your compliance activity (for team/B2B accounts).",
    required: false,
    order: 3,
  },
];

async function seedConsentPurposes() {
  for (const p of CONSENT_PURPOSES) {
    await prisma.consentPurpose.upsert({
      where: { key: p.key },
      update: {
        title: p.title,
        description: p.description,
        required: p.required,
        order: p.order,
      },
      create: p,
    });
  }
}

async function seedPlans() {
  const plans = [
    {
      key: "free",
      name: "Free",
      priceMonthly: 0,
      priceAnnual: 0,
      currency: "INR",
      seatLimit: 1,
      features: { ai: false, governance: false, frameworks: [], export: false },
    },
    {
      key: "starter",
      name: "Starter",
      priceMonthly: 49900,
      priceAnnual: 499000,
      currency: "INR",
      seatLimit: 5,
      features: { ai: false, governance: true, frameworks: ["dpdp"], export: false },
    },
    {
      key: "professional",
      name: "Professional",
      priceMonthly: 149900,
      priceAnnual: 1499000,
      currency: "INR",
      seatLimit: 25,
      features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001"], export: true },
    },
    {
      key: "enterprise",
      name: "Enterprise",
      priceMonthly: 499900,
      priceAnnual: 4999000,
      currency: "INR",
      seatLimit: 999,
      features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true },
    },
    {
      key: "consultant",
      name: "Consultant",
      priceMonthly: 99900,
      priceAnnual: 999000,
      currency: "INR",
      seatLimit: 999,
      features: { ai: true, governance: true, frameworks: ["dpdp", "iso_27001", "sebi_cscrf"], export: true, multiOrg: true },
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { key: plan.key as PlanKey },
      update: { ...plan, key: plan.key as PlanKey },
      create: { ...plan, key: plan.key as PlanKey },
    });
  }
  console.info(`  Plans seeded: ${plans.length}`);
}

async function seedUsers() {
  const password = await bcrypt.hash("Password123!", 12);

  // Platform owner — Super Admin
  await prisma.user.upsert({
    where: { email: "superadmin@dpdp.test" },
    update: { role: "SUPER_ADMIN" },
    create: {
      email: "superadmin@dpdp.test",
      name: "Platform Owner",
      passwordHash: password,
      role: "SUPER_ADMIN",
      emailVerified: new Date(),
      consentAt: new Date(),
    },
  });

  // Company + Admin
  const org = await prisma.organization.upsert({
    where: { id: "seed-org-acme" },
    update: {},
    create: {
      id: "seed-org-acme",
      name: "Acme Corp",
      billingEmail: "billing@acme.test",
    },
  });
  await prisma.user.upsert({
    where: { email: "admin@acme.test" },
    update: { role: "ADMIN", orgId: org.id },
    create: {
      email: "admin@acme.test",
      name: "Ravi Admin",
      passwordHash: password,
      role: "ADMIN",
      orgId: org.id,
      emailVerified: new Date(),
      consentAt: new Date(),
    },
  });

  // Enterprise subscription → every feature (governance + monitoring) unlocked,
  // so the admin demo org exercises the full workspace (board, all consoles).
  const acmePeriodEnd = new Date();
  acmePeriodEnd.setFullYear(acmePeriodEnd.getFullYear() + 1);
  await prisma.subscription.upsert({
    where: { orgId: org.id },
    update: { planKey: "enterprise", status: "active" },
    create: {
      orgId: org.id,
      planKey: "enterprise",
      status: "active",
      billingCycle: "annual",
      currentPeriodEnd: acmePeriodEnd,
    },
  });
}

// Consultant + a few client orgs with engagements (managed-compliance demo).
async function seedConsultant() {
  const password = await bcrypt.hash("Password123!", 12);
  const consultant = await prisma.user.upsert({
    where: { email: "consultant@dataspace.test" },
    update: {
      role: "CONSULTANT",
      passwordHash: password,
      emailVerified: new Date(),
    },
    create: {
      email: "consultant@dataspace.test",
      name: "Priya Consultant",
      passwordHash: password,
      role: "CONSULTANT",
      emailVerified: new Date(),
      consentAt: new Date(),
    },
  });

  const clients = [
    { id: "seed-client-orbit", name: "Orbit Capital" },
    { id: "seed-client-zenith", name: "Zenith NBFC" },
    { id: "seed-client-pinnacle", name: "Pinnacle Broking" },
  ];
  for (const c of clients) {
    await prisma.organization.upsert({
      where: { id: c.id },
      update: { name: c.name },
      create: { id: c.id, name: c.name },
    });
    await prisma.clientEngagement.upsert({
      where: {
        consultantUserId_clientOrgId: {
          consultantUserId: consultant.id,
          clientOrgId: c.id,
        },
      },
      update: {},
      create: {
        consultantUserId: consultant.id,
        clientOrgId: c.id,
        status: "active",
      },
    });
  }
  return clients.length;
}

/**
 * Grant SEBI CSCRF as an a-la-carte FrameworkEntitlement to the given orgs.
 * SEBI is a standalone product (not bundled with any plan), so demo orgs that
 * should have it need an explicit, active entitlement row. Idempotent.
 */
async function seedSebiEntitlements(orgIds: string[]) {
  for (const orgId of orgIds) {
    await prisma.frameworkEntitlement.upsert({
      where: { orgId_frameworkKey: { orgId, frameworkKey: "sebi_cscrf" } },
      update: { status: "active", source: "purchase", expiresAt: null },
      create: {
        orgId,
        frameworkKey: "sebi_cscrf",
        source: "purchase",
        status: "active",
      },
    });
  }
}

async function seedIsoEntitlements(orgIds: string[]) {
  for (const orgId of orgIds) {
    await prisma.frameworkEntitlement.upsert({
      where: { orgId_frameworkKey: { orgId, frameworkKey: "iso_27001" } },
      update: { status: "active", source: "purchase", expiresAt: null },
      create: {
        orgId,
        frameworkKey: "iso_27001",
        source: "purchase",
        status: "active",
      },
    });
  }
}

// Full-access demo account. SUPER_ADMIN clears every role gate (admin pages via
// roleRank, the consultant portal via isConsultant/canAccessClient), and the
// org's Consultant subscription is a superset plan, so every plan feature is
// unlocked too. One login that can see and do everything.
async function seedDemoAllAccess(clientOrgIds: string[]) {
  const password = await bcrypt.hash("Password123!", 12);

  const org = await prisma.organization.upsert({
    where: { id: "seed-org-demo" },
    update: { name: "Dataspace Demo" },
    create: {
      id: "seed-org-demo",
      name: "Dataspace Demo",
      billingEmail: "billing@demo.test",
    },
  });

  const demo = await prisma.user.upsert({
    where: { email: "demo@dataspace.test" },
    update: {
      role: "SUPER_ADMIN",
      orgId: org.id,
      passwordHash: password,
      emailVerified: new Date(),
    },
    create: {
      email: "demo@dataspace.test",
      name: "Demo (All Access)",
      passwordHash: password,
      role: "SUPER_ADMIN",
      orgId: org.id,
      emailVerified: new Date(),
      consentAt: new Date(),
    },
  });

  // Active Consultant subscription → every plan feature is unlocked.
  const periodEnd = new Date();
  periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  await prisma.subscription.upsert({
    where: { orgId: org.id },
    update: {
      planKey: "consultant",
      status: "active",
      billingCycle: "annual",
      currentPeriodEnd: periodEnd,
    },
    create: {
      orgId: org.id,
      planKey: "consultant",
      status: "active",
      billingCycle: "annual",
      currentPeriodEnd: periodEnd,
    },
  });

  // Give the demo user engagements on the existing client orgs so the
  // consultant portal is populated when they log in.
  for (const clientOrgId of clientOrgIds) {
    await prisma.clientEngagement.upsert({
      where: {
        consultantUserId_clientOrgId: {
          consultantUserId: demo.id,
          clientOrgId,
        },
      },
      update: { status: "active" },
      create: {
        consultantUserId: demo.id,
        clientOrgId,
        status: "active",
      },
    });
  }
}

async function main() {
  console.info("Seeding consent purposes…");
  await seedConsentPurposes();
  console.info("Seeding plans…");
  await seedPlans();
  console.info("Seeding demo users…");
  await seedUsers();
  console.info("Seeding GovernanceOps control library…");
  const grc = await seedGovernanceOps(prisma);
  console.info(
    `GovernanceOps seeded: ${grc.controls} controls · ${grc.questions} questions · ${grc.mappings} DPDP mappings · ${grc.dependencies} dependencies · ${grc.plans} plans · ${grc.catalogs} catalogs.`,
  );
  // SEBI CSCRF is a standalone framework with its own native SEBI-* controls —
  // it is NOT crosswalked onto the DPDP control library (the two are independent
  // products). Seed only the standalone control set.
  const sebiStandalone = await seedSebiCscrfStandalone(prisma);
  console.info(
    `SEBI CSCRF standalone seeded: ${sebiStandalone.controls} native controls, ` +
      `${sebiStandalone.questions} new questions, ${sebiStandalone.mappings} mappings.`,
  );
  // ISO/IEC 27001:2022 — standalone framework with its own native ISO-* controls
  // (Annex A + clauses 4–10). Independent of DPDP/SEBI (shared evidence only).
  const isoStandalone = await seedIso27001Standalone(prisma);
  console.info(
    `ISO 27001:2022 standalone seeded: ${isoStandalone.controls} native controls, ` +
      `${isoStandalone.questions} new questions, ${isoStandalone.mappings} mappings.`,
  );
  const reg = await seedRegUpdates(prisma);
  console.info(`Regulatory Watch updates seeded: ${reg.updates}.`);
  const benchmarks = await seedBenchmarks(prisma, "2026-Q2");
  console.info(`Benchmark snapshots: ${benchmarks}.`);
  const clientCount = await seedConsultant();
  console.info(`Consultant + ${clientCount} client engagements seeded.`);
  await seedDemoAllAccess([
    "seed-client-orbit",
    "seed-client-zenith",
    "seed-client-pinnacle",
  ]);
  console.info("Full-access demo user seeded: demo@dataspace.test");

  // SEBI CSCRF is a standalone product, no longer bundled with any DPDP plan.
  // Grant it a-la-carte to the demo orgs that should showcase it (Acme + the
  // all-access demo org). Other seed orgs (e.g. seed-client-orbit) stay
  // un-entitled so the gate-blocked path remains demoable.
  await seedSebiEntitlements(["seed-org-acme", "seed-org-demo"]);
  console.info(
    "SEBI CSCRF entitlements seeded for: seed-org-acme, seed-org-demo",
  );
  await seedIsoEntitlements(["seed-org-acme", "seed-org-demo"]);
  console.info(
    "ISO 27001:2022 entitlements seeded for: seed-org-acme, seed-org-demo",
  );
  console.info(
    "Done. Demo logins (password: Password123!): demo@dataspace.test (all access), superadmin@dpdp.test, admin@acme.test",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
