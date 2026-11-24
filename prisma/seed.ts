import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { assertSeedTargetAllowed, demoPasswordFrom } from "./seed-guard";
import {
  seedGovernanceOps,
  seedSebiCscrfStandalone,
  seedIso27001Standalone,
  seedRegUpdates,
  seedBenchmarks,
} from "./seed-governanceops";

// Make DATABASE_URL available when the seed runs directly (`npm run db:seed`)
// instead of through a script that exports it. Never overrides real env vars.
dotenv.config();
dotenv.config({ path: ".env.local" });

// The dev bootstrap (scripts/migrate-and-grant.dev.mjs) can pass the target
// database explicitly as --database-url=...
const argvDbUrl = process.argv
  .find((a) => a.startsWith("--database-url="))
  ?.slice("--database-url=".length);

// SEC-01 (docs/review/2026-11-22): this seed creates demo users — including a
// SUPER_ADMIN — with a known password. Refuse to run it against any remote
// database or a production environment unless the operator explicitly opts in
// with ALLOW_NON_LOCAL_SEED=true.
assertSeedTargetAllowed(argvDbUrl ?? process.env.DATABASE_URL);

// The demo password is generated per run (or read from DEMO_PASSWORD), never a
// hard-coded literal. It is written to a gitignored file so local tooling and
// the e2e specs can log in without a shared committed secret.
const DEMO_PASSWORD_FILE = path.resolve(
  __dirname,
  ".secrets",
  "demo-password.txt",
);

function writeDemoPasswordFile(password: string) {
  fs.mkdirSync(path.dirname(DEMO_PASSWORD_FILE), { recursive: true });
  fs.writeFileSync(DEMO_PASSWORD_FILE, password + "\n", { mode: 0o600 });
}

const prisma = new PrismaClient();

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

async function seedUsers(demoPassword: string) {
  const password = await bcrypt.hash(demoPassword, 12);

  // Platform owner — Super Admin
  await prisma.user.upsert({
    where: { email: "superadmin@dpdp.test" },
    update: { role: "SUPER_ADMIN" },
    create: {
      email: "superadmin@dpdp.test",
      name: "Platform Owner",
      passwordHash: password,
      role: "SUPER_ADMIN",
      emailVerified: true,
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
      emailVerified: true,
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
async function seedConsultant(demoPassword: string) {
  const password = await bcrypt.hash(demoPassword, 12);
  const consultant = await prisma.user.upsert({
    where: { email: "consultant@dataspace.test" },
    update: {
      role: "CONSULTANT",
      passwordHash: password,
      emailVerified: true,
    },
    create: {
      email: "consultant@dataspace.test",
      name: "Priya Consultant",
      passwordHash: password,
      role: "CONSULTANT",
      emailVerified: true,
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
async function seedDemoAllAccess(clientOrgIds: string[], demoPassword: string) {
  const password = await bcrypt.hash(demoPassword, 12);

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
      emailVerified: true,
    },
    create: {
      email: "demo@dataspace.test",
      name: "Demo (All Access)",
      passwordHash: password,
      role: "SUPER_ADMIN",
      orgId: org.id,
      emailVerified: true,
      consentAt: new Date(),
    },
  });

  // Active subscription → all plan features unlocked for demo org.
  const periodEnd = new Date();
  periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  await prisma.subscription.upsert({
    where: { orgId: org.id },
    update: {
      planKey: "enterprise",
      status: "active",
      billingCycle: "annual",
      currentPeriodEnd: periodEnd,
      seatsUsed: 10,
    },
    create: {
      orgId: org.id,
      planKey: "enterprise",
      status: "active",
      billingCycle: "annual",
      currentPeriodEnd: periodEnd,
      seatsUsed: 10,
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
  const { password: demoPassword, generated } = demoPasswordFrom();
  writeDemoPasswordFile(demoPassword);

  console.info("Seeding consent purposes…");
  await seedConsentPurposes();
  // Plans must exist before any Subscription can reference them.
  console.info("Seeding GovernanceOps control library (incl. SaaS plans)…");
  const grc = await seedGovernanceOps(prisma);
  console.info(
    `GovernanceOps seeded: ${grc.controls} controls · ${grc.questions} questions · ${grc.mappings} DPDP mappings · ${grc.dependencies} dependencies · ${grc.plans} plans · ${grc.catalogs} catalogs.`,
  );
  console.info("Seeding demo users & subscriptions…");
  await seedUsers(demoPassword);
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
  const clientCount = await seedConsultant(demoPassword);
  console.info(`Consultant + ${clientCount} client engagements seeded.`);
  await seedDemoAllAccess(
    ["seed-client-orbit", "seed-client-zenith", "seed-client-pinnacle"],
    demoPassword,
  );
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
  // Do not print the demo password to logs (SEC-01): it is in the gitignored
  // file written above.
  console.info(
    `Done. Demo logins (password ${
      generated ? "generated and written to" : "written to"
    } ${path.relative(process.cwd(), DEMO_PASSWORD_FILE)}): demo@dataspace.test (all access), superadmin@dpdp.test, admin@acme.test, consultant@dataspace.test`,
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
