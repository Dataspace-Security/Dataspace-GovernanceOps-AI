// One-off: give the Dataspace Demo org (seed-org-demo) a populated, healthy
// ISO/IEC 27001:2022 ISMS — every register filled with realistic data so the
// workspace dashboard, ISMS calendar, report/audit-pack PDFs and ZIP all show
// real numbers, and the e2e golden path (#497) has data to drive. A few items
// are deliberately left overdue/open so alerts and the calendar aren't empty.
//
// Idempotent: each register is seeded only when empty for the org, so re-running
// is safe. Acme (seed-org-acme) is left untouched — e2e relies on it.
// Run: set -a; source .env; set +a; npx tsx scripts/seed-demo-iso-healthy.ts
import { prisma } from "../src/lib/prisma";
import { ISO_27001_ANNEX_A } from "../prisma/seed-data/iso-27001-catalog";
import { getOrCreateIsoAssessment } from "../src/lib/iso/assessment";

const ORG = "seed-org-demo";
const DAY = 86_400_000;
const at = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY);

async function seedIfEmpty(
  label: string,
  count: () => Promise<number>,
  create: () => Promise<number>,
) {
  const n = await count();
  if (n > 0) {
    console.log(`  ${label}: ${n} present — skipped`);
    return;
  }
  const made = await create();
  console.log(`  ${label}: created ${made}`);
}

async function main() {
  console.log(`Seeding ISO demo ISMS for ${ORG}…`);

  // ── ISMS profile (clause 4.3 scope + 4.1/4.2 context) ──
  await prisma.isoProfile.upsert({
    where: { orgId: ORG },
    update: {},
    create: {
      orgId: ORG,
      scope:
        "The ISMS covers the design, development, hosting and support of the " +
        "Dataspace GovernanceOps SaaS platform, including the production cloud " +
        "environment, the engineering and customer-success functions, and the " +
        "corporate IT used to deliver the service. Head office: Bengaluru, India.",
      context: {
        boundaries:
          "Production AWS (ap-south-1), corporate Google Workspace, the " +
          "engineering CI/CD pipeline, and supporting SaaS (Jira, M365).",
        exclusions:
          "Physical data-centre operations (outsourced to AWS, covered by " +
          "their certifications) and the marketing website CMS.",
        interestedParties:
          "Customers, employees, SEBI/DPB regulators, cloud providers, investors.",
      },
      riskMethod:
        "Likelihood × impact (1–5) scoring with a documented risk-acceptance " +
        "threshold; residual risk re-scored after treatment (ISO 27005).",
    },
  });
  console.log("  profile: upserted");

  // ── Scope statement (clause 4.3, approved) — feeds manual-ready + report ──
  await prisma.isoScopeStatement.upsert({
    where: { orgId: ORG },
    update: {},
    create: {
      orgId: ORG,
      content:
        "Dataspace operates an Information Security Management System certified " +
        "to ISO/IEC 27001:2022.\n\nThe scope of the ISMS is the provision of the " +
        "Dataspace GovernanceOps compliance SaaS — its development, secure cloud " +
        "hosting and customer support — together with the corporate information " +
        "systems that support service delivery.\n\nExclusions: physical " +
        "data-centre controls are inherited from AWS; the public marketing site " +
        "is out of scope. The Statement of Applicability records all Annex A " +
        "controls and their applicability.",
      source: "edited",
      status: "approved",
      approvedByName: "A. Sharma (CISO)",
      approvedAt: at(-40),
    },
  });
  console.log("  scope statement: upserted (approved)");

  const ROLES = [
    "CISO",
    "ISMS Manager",
    "Head of IT",
    "DPO",
    "SecOps Lead",
    "HR Lead",
  ];

  // ── Statement of Applicability — all 93 Annex A controls, healthy mix ──
  await seedIfEmpty(
    "SoA entries",
    () => prisma.isoSoaEntry.count({ where: { orgId: ORG } }),
    async () => {
      let made = 0;
      for (let i = 0; i < ISO_27001_ANNEX_A.length; i++) {
        const c = ISO_27001_ANNEX_A[i];
        const excluded = i % 19 === 5; // ~5% not applicable
        const status = excluded
          ? "not_applicable"
          : i % 11 === 0
            ? "planned"
            : i % 6 === 0
              ? "in_progress"
              : "implemented";
        await prisma.isoSoaEntry.upsert({
          where: { orgId_controlCode: { orgId: ORG, controlCode: c.code } },
          update: {},
          create: {
            orgId: ORG,
            controlCode: c.code,
            applicable: !excluded,
            justification: excluded
              ? `Excluded: ${c.title.toLowerCase()} is not relevant to the cloud-only operating model (no in-scope assets).`
              : `Applicable: implemented to address risks to ${c.title.toLowerCase()}; covered by the ISMS policy set and operational procedures.`,
            status,
            owner: ROLES[i % ROLES.length],
          },
        });
        made++;
      }
      return made;
    },
  );

  // ── Conformance assessment (clauses 4–10) — healthy posture ──
  const assessmentId = await getOrCreateIsoAssessment(ORG);
  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  for (let i = 0; i < items.length; i++) {
    const status =
      i % 13 === 4 ? "partial" : i % 23 === 9 ? "na" : "implemented";
    await prisma.assessmentItem.update({
      where: { id: items[i].id },
      data: { status },
    });
  }
  console.log(`  conformance: scored ${items.length} clause items`);

  // ── Control evidence (clause 7.5 / control file) — some stale for calendar ──
  await seedIfEmpty(
    "control evidence",
    () => prisma.isoControlEvidence.count({ where: { orgId: ORG } }),
    async () => {
      const ev = [
        ["A.5.1", "Information Security Policy v3 (approved)", -30, 335],
        ["A.5.15", "Access Control Policy + RBAC matrix", -60, 305],
        ["A.8.8", "Monthly vulnerability scan report", -20, 10],
        ["A.8.13", "Backup & restore-test runbook", -90, -5], // stale
        ["A.5.30", "ICT continuity (DR) test report", -120, -15], // stale
        ["A.6.3", "Security awareness completion record", -45, 320],
        ["A.8.16", "SIEM monitoring dashboard export", -7, 23],
      ] as const;
      for (const [code, label, revOff, validOff] of ev) {
        await prisma.isoControlEvidence.create({
          data: {
            orgId: ORG,
            controlCode: code,
            label,
            source: "manual",
            reviewedAt: at(revOff),
            validUntil: at(validOff),
          },
        });
      }
      return ev.length;
    },
  );

  // ── Risk register (+ residuals, one overdue review) ──
  await seedIfEmpty(
    "risks",
    () => prisma.isoRiskItem.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Cloud account compromise via leaked credentials",
          "Production AWS",
          4,
          5,
          "mitigate",
          ["A.5.17", "A.8.5"],
          2,
          2,
          "open",
          60,
          null,
        ],
        [
          "Ransomware on engineering endpoints",
          "Laptops",
          3,
          5,
          "mitigate",
          ["A.8.7", "A.8.13"],
          2,
          3,
          "treated",
          90,
          null,
        ],
        [
          "Supplier (SaaS) data breach",
          "Third parties",
          3,
          4,
          "mitigate",
          ["A.5.19", "A.5.22"],
          2,
          2,
          "open",
          -10,
          null,
        ], // overdue review
        [
          "Insider data exfiltration",
          "Customer data",
          2,
          5,
          "mitigate",
          ["A.8.12", "A.5.18"],
          1,
          4,
          "treated",
          120,
          null,
        ],
        [
          "Prolonged cloud-region outage",
          "Production AWS",
          2,
          4,
          "accept",
          ["A.5.29", "A.5.30"],
          2,
          3,
          "accepted",
          150,
          "CISO",
        ],
        [
          "Misconfigured S3 bucket exposure",
          "Object storage",
          3,
          4,
          "mitigate",
          ["A.8.9", "A.8.12"],
          1,
          2,
          "treated",
          75,
          null,
        ],
      ] as const;
      for (const [
        title,
        asset,
        l,
        im,
        treatment,
        cc,
        rl,
        ri,
        status,
        rev,
        acceptedBy,
      ] of rows) {
        await prisma.isoRiskItem.create({
          data: {
            orgId: ORG,
            title,
            asset,
            likelihood: l,
            impact: im,
            treatment,
            controlCodes: cc as unknown as string[],
            ownerRole: "CISO",
            status,
            reviewDate: at(rev),
            residualLikelihood: rl,
            residualImpact: ri,
            acceptedBy: acceptedBy ?? null,
            acceptedAt: acceptedBy ? at(-20) : null,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Risk-treatment burndown snapshots (trend) ──
  await seedIfEmpty(
    "risk snapshots",
    () => prisma.isoRiskSnapshot.count({ where: { orgId: ORG } }),
    async () => {
      const snaps = [
        [-120, 9, 3, 2, 3, 3, 1, 2, 1],
        [-60, 7, 1, 3, 2, 2, 0, 4, 2],
        [-15, 6, 1, 3, 2, 1, 0, 5, 1],
      ] as const;
      for (const [
        off,
        openTotal,
        untreated,
        low,
        medium,
        high,
        critical,
        residualRecorded,
        residualAccepted,
      ] of snaps) {
        await prisma.isoRiskSnapshot.create({
          data: {
            orgId: ORG,
            capturedAt: at(off),
            openTotal,
            untreated,
            low,
            medium,
            high,
            critical,
            residualRecorded,
            residualAccepted,
          },
        });
      }
      return snaps.length;
    },
  );

  // ── Objectives (clause 6.2) ──
  await seedIfEmpty(
    "objectives",
    () => prisma.isoObjective.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Reduce mean time to patch critical vulns",
          "patch within SLA",
          "days",
          21,
          7,
          9,
          40,
          "in_progress",
          ["A.8.8"],
        ],
        [
          "Achieve 100% security-awareness completion",
          "completion rate",
          "%",
          82,
          100,
          96,
          25,
          "in_progress",
          ["A.6.3"],
        ],
        [
          "Zero high/critical SoA gaps at surveillance",
          "open gaps",
          "count",
          8,
          0,
          1,
          -10,
          "in_progress",
          ["A.5.1"],
        ], // overdue
        [
          "Maintain ≥99.9% platform availability",
          "uptime",
          "%",
          99.7,
          99.9,
          99.95,
          120,
          "achieved",
          ["A.5.30"],
        ],
      ] as const;
      for (const [
        title,
        metric,
        unit,
        baseline,
        target,
        current,
        due,
        status,
        cc,
      ] of rows) {
        await prisma.isoObjective.create({
          data: {
            orgId: ORG,
            title,
            description: `Tracked monthly by the ISMS Manager; ${metric}.`,
            ownerRole: "ISMS Manager",
            metric,
            unit,
            baseline,
            target,
            current,
            dueDate: at(due),
            status,
            controlCodes: cc as unknown as string[],
            lastReviewedAt: at(-25),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Monitoring & measurement (9.1) + readings (trend) ──
  await seedIfEmpty(
    "measures",
    () => prisma.isoMeasure.count({ where: { orgId: ORG } }),
    async () => {
      const measures = [
        [
          "Critical vulnerability remediation time",
          "Mean days from detection to patch",
          "monthly",
          "< 7 days",
          ["12 days", "9 days", "7 days"],
        ],
        [
          "Phishing-simulation click rate",
          "% of staff clicking the test lure",
          "quarterly",
          "< 5%",
          ["9%", "6%", "4%"],
        ],
        [
          "Backup restore-test success rate",
          "% of restore tests passing",
          "quarterly",
          ">= 99%",
          ["97%", "99%", "100%"],
        ],
      ] as const;
      let made = 0;
      for (const [name, method, cadence, target, results] of measures) {
        const m = await prisma.isoMeasure.create({
          data: {
            orgId: ORG,
            name,
            method,
            cadence,
            monitorRole: "SecOps Lead",
            analysisCadence: "quarterly",
            analysisRole: "CISO",
            target,
            lastResult: results[results.length - 1],
            lastMeasuredAt: at(-5),
            controlCodes: ["A.8.16"],
            status: "active",
          },
        });
        for (let r = 0; r < results.length; r++) {
          await prisma.isoMeasurement.create({
            data: {
              orgId: ORG,
              measureId: m.id,
              value: results[r],
              measuredAt: at(-90 + r * 40),
            },
          });
        }
        made++;
      }
      return made;
    },
  );

  // ── Asset inventory (5.9 / 5.12) ──
  await seedIfEmpty(
    "assets",
    () => prisma.isoAsset.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Customer compliance database",
          "information",
          "restricted",
          "AWS RDS (ap-south-1)",
          "DPO",
        ],
        [
          "GovernanceOps application",
          "software",
          "confidential",
          "AWS ECS",
          "Head of IT",
        ],
        [
          "Engineering laptops",
          "hardware",
          "internal",
          "Endpoint fleet (MDM)",
          "Head of IT",
        ],
        [
          "Production AWS environment",
          "service",
          "restricted",
          "AWS ap-south-1",
          "SecOps Lead",
        ],
        [
          "Engineering team",
          "people",
          "internal",
          "Bengaluru office / remote",
          "HR Lead",
        ],
        ["Head office", "facility", "internal", "Bengaluru", "Head of IT"],
      ] as const;
      for (const [
        name,
        assetType,
        classification,
        location,
        ownerRole,
      ] of rows) {
        await prisma.isoAsset.create({
          data: {
            orgId: ORG,
            name,
            assetType,
            classification,
            location,
            ownerRole,
            controlCodes: ["A.5.9", "A.5.12"],
            status: "active",
          },
        });
      }
      return rows.length;
    },
  );

  // ── Suppliers (5.19–5.23), one overdue review ──
  await seedIfEmpty(
    "suppliers",
    () => prisma.isoSupplier.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Amazon Web Services",
          "Cloud hosting",
          "critical",
          "restricted",
          true,
          "annual",
          -200,
        ],
        [
          "Atlassian (Jira)",
          "Issue tracking",
          "medium",
          "internal",
          true,
          "annual",
          -60,
        ],
        [
          "Microsoft 365",
          "Email & docs",
          "high",
          "confidential",
          true,
          "annual",
          -400,
        ], // overdue
        [
          "Datadog",
          "Monitoring",
          "medium",
          "internal",
          true,
          "semiannual",
          -30,
        ],
        [
          "A small analytics vendor",
          "Product analytics",
          "low",
          "internal",
          false,
          "annual",
          -90,
        ],
      ] as const;
      for (const [
        name,
        service,
        tier,
        dataAccess,
        agreementInPlace,
        reviewCadence,
        revOff,
      ] of rows) {
        await prisma.isoSupplier.create({
          data: {
            orgId: ORG,
            name,
            service,
            tier,
            dataAccess,
            ownerRole: "SecOps Lead",
            agreementInPlace,
            reviewCadence,
            lastReviewedAt: at(revOff),
            controlCodes: ["A.5.19", "A.5.20"],
            status: "active",
          },
        });
      }
      return rows.length;
    },
  );

  // ── Continuity & ICT readiness (5.29 / 5.30), one overdue test ──
  await seedIfEmpty(
    "continuity plans",
    () => prisma.isoContinuityPlan.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Customer-facing API",
          "ict_service",
          "critical",
          4,
          1,
          "annual",
          -200,
        ], // overdue test (>1yr)
        [
          "Compliance database",
          "ict_service",
          "critical",
          2,
          1,
          "semiannual",
          -60,
        ],
        ["Payroll process", "business_process", "high", 24, 24, "annual", -120],
        ["Bengaluru office", "site", "medium", 48, null, "annual", -150],
      ] as const;
      for (const [
        name,
        planType,
        criticality,
        rto,
        rpo,
        testCadence,
        testOff,
      ] of rows) {
        await prisma.isoContinuityPlan.create({
          data: {
            orgId: ORG,
            name,
            planType,
            criticality,
            description: `Continuity arrangements for ${name.toLowerCase()} covering disruption scenarios in scope of the ISMS.`,
            rtoHours: rto,
            rpoHours: rpo,
            strategy:
              "Active-active across two availability zones with hourly snapshots; documented manual fallback.",
            ownerRole: "Head of IT",
            testCadence,
            lastTestedAt: at(testOff),
            controlCodes: ["A.5.29", "A.5.30"],
            status: "active",
          },
        });
      }
      return rows.length;
    },
  );

  // ── Vulnerabilities / patches / backups (8.8 / 8.13), one overdue ──
  await seedIfEmpty(
    "vulnerabilities",
    () => prisma.isoVulnerability.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "OpenSSL CVE-2026-0001 on edge nodes",
          "vulnerability",
          "critical",
          "scan",
          "CVE-2026-0001",
          "Edge gateway",
          "in_progress",
          -3,
        ], // overdue
        [
          "Quarterly OS patch baseline",
          "patch",
          "medium",
          "scan",
          "PATCH-2026-Q2",
          "Server fleet",
          "open",
          14,
        ],
        [
          "Primary DB nightly backup restore test",
          "backup",
          "high",
          "audit",
          "BKP-DB-01",
          "Compliance DB",
          "open",
          9,
        ],
        [
          "Jira plugin advisory",
          "vulnerability",
          "low",
          "vendor",
          "ATL-2026-77",
          "Jira",
          "resolved",
          -20,
        ],
        [
          "Container base-image update",
          "patch",
          "medium",
          "scan",
          "IMG-2026-05",
          "ECS images",
          "resolved",
          -40,
        ],
      ] as const;
      for (const [
        title,
        category,
        severity,
        source,
        reference,
        affectedAsset,
        status,
        dueOff,
      ] of rows) {
        await prisma.isoVulnerability.create({
          data: {
            orgId: ORG,
            title,
            category,
            severity,
            source,
            reference,
            affectedAsset,
            ownerRole: "SecOps Lead",
            status,
            dueDate: at(dueOff),
            resolvedAt: status === "resolved" ? at(dueOff) : null,
            controlCodes: category === "backup" ? ["A.8.13"] : ["A.8.8"],
          },
        });
      }
      return rows.length;
    },
  );

  // ── Access-review campaigns (5.18), one overdue + completed outcomes ──
  await seedIfEmpty(
    "access reviews",
    () => prisma.isoAccessReview.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Q1 Production AWS IAM review",
          "AWS production IAM",
          "quarterly",
          "completed",
          -80,
          38,
          6,
        ],
        [
          "Q2 Production AWS IAM review",
          "AWS production IAM",
          "quarterly",
          "in_progress",
          -5,
          null,
          null,
        ], // overdue
        [
          "Annual SaaS admin recertification",
          "M365 / Jira admins",
          "annual",
          "planned",
          30,
          null,
          null,
        ],
        [
          "Finance system access review",
          "ERP finance roles",
          "semiannual",
          "completed",
          -40,
          22,
          3,
        ],
      ] as const;
      for (const [
        name,
        scope,
        cadence,
        status,
        dueOff,
        reviewed,
        revoked,
      ] of rows) {
        await prisma.isoAccessReview.create({
          data: {
            orgId: ORG,
            name,
            scope,
            reviewerRole: "Head of IT",
            cadence,
            status,
            dueDate: at(dueOff),
            completedAt: status === "completed" ? at(dueOff) : null,
            entriesReviewed: reviewed,
            accessRevoked: revoked,
            controlCodes: ["A.5.18"],
          },
        });
      }
      return rows.length;
    },
  );

  // ── Legal & regulatory requirements (5.31) ──
  await seedIfEmpty(
    "legal requirements",
    () => prisma.isoLegalRequirement.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Digital Personal Data Protection Act, 2023",
          "statutory",
          "India",
          "addressed",
        ],
        [
          "SEBI CSCRF (where clients are REs)",
          "regulatory",
          "India",
          "assessed",
        ],
        [
          "Customer MSAs — security schedule",
          "contractual",
          "Global",
          "addressed",
        ],
        [
          "CERT-In 6-hour incident reporting directive",
          "regulatory",
          "India",
          "identified",
        ],
      ] as const;
      for (const [title, requirementType, jurisdiction, status] of rows) {
        await prisma.isoLegalRequirement.create({
          data: {
            orgId: ORG,
            title,
            requirementType,
            jurisdiction,
            obligationSummary: `Obligations under ${title} relevant to the confidentiality, integrity and availability of in-scope information.`,
            howAddressed:
              "Mapped to Annex A controls and the ISMS policy set; reviewed for currency by the DPO/Legal.",
            ownerRole: "DPO",
            status,
            controlCodes: ["A.5.31"],
            nextReviewDate: at(120),
            lastReviewedAt: at(-40),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Interested parties (4.2) ──
  await seedIfEmpty(
    "interested parties",
    () => prisma.isoInterestedParty.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Customers",
          "customer",
          "high",
          "Security & availability of their data; audit evidence on request.",
        ],
        [
          "Employees",
          "internal",
          "medium",
          "Clear security responsibilities, training and tooling.",
        ],
        [
          "SEBI / Data Protection Board",
          "regulator",
          "high",
          "Compliance with applicable regulation and timely reporting.",
        ],
        [
          "Cloud & SaaS providers",
          "supplier",
          "medium",
          "Shared-responsibility security obligations.",
        ],
        [
          "Investors / Board",
          "internal",
          "high",
          "Assurance that information-security risk is managed.",
        ],
      ] as const;
      for (const [name, category, influence, needs] of rows) {
        await prisma.isoInterestedParty.create({
          data: {
            orgId: ORG,
            name,
            category,
            needs,
            howAddressed:
              "Requirements feed the ISMS scope, risk assessment and objectives; reviewed at management review.",
            ownerRole: "ISMS Manager",
            influence,
            status: "active",
            nextReviewDate: at(150),
            lastReviewedAt: at(-50),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Context issues (4.1) ──
  await seedIfEmpty(
    "context issues",
    () => prisma.isoContextIssue.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "DPDP Act enforcement ramp-up",
          "external",
          "legal_regulatory",
          "threat",
        ],
        [
          "Customer demand for ISO certification",
          "external",
          "market",
          "opportunity",
        ],
        ["Multi-cloud expansion", "internal", "technological", "both"],
        ["Security-talent shortage", "external", "social", "threat"],
      ] as const;
      for (const [title, context, category, nature] of rows) {
        await prisma.isoContextIssue.create({
          data: {
            orgId: ORG,
            title,
            context,
            category,
            description: `${title} — assessed for its relevance to the ISMS and its objectives.`,
            implication:
              "Considered in risk assessment and reviewed at management review.",
            nature,
            status: "active",
            ownerRole: "ISMS Manager",
            nextReviewDate: at(160),
            lastReviewedAt: at(-55),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Roles & responsibilities (5.3) — incl. the two mandatory duties ──
  await seedIfEmpty(
    "roles",
    () => prisma.isoRole.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        ["CISO", "A. Sharma", "governance", true, true],
        ["ISMS Manager", "R. Iyer", "compliance", true, true],
        ["Risk Owner", "A. Sharma", "risk", false, false],
        ["Head of IT", "M. Khan", "operations", false, false],
        ["Incident Response Lead", "S. Nair", "incident", false, false],
      ] as const;
      for (const [
        roleTitle,
        assignee,
        area,
        ensuresConformance,
        reportsPerformance,
      ] of rows) {
        await prisma.isoRole.create({
          data: {
            orgId: ORG,
            roleTitle,
            assignee,
            responsibilities: `${roleTitle} responsibilities for establishing, operating and improving the ISMS.`,
            authority: "Delegated by top management per the ISMS charter.",
            area,
            ensuresConformance,
            reportsPerformance,
            status: "active",
            nextReviewDate: at(200),
            lastReviewedAt: at(-30),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Continual improvement / OFIs (10.1) ──
  await seedIfEmpty(
    "improvements",
    () => prisma.isoImprovement.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Roll out a central secrets vault",
          "management_review",
          "high",
          "in_progress",
          45,
        ],
        [
          "Automate evidence collection from connectors",
          "audit",
          "medium",
          "approved",
          90,
        ],
        [
          "Tighten phishing-simulation cadence",
          "monitoring",
          "medium",
          "implemented",
          -20,
        ],
        [
          "Adopt risk quantification for top risks",
          "risk_review",
          "low",
          "proposed",
          120,
        ],
      ] as const;
      for (const [title, source, priority, status, targetOff] of rows) {
        await prisma.isoImprovement.create({
          data: {
            orgId: ORG,
            title,
            description: `${title} to improve the suitability, adequacy and effectiveness of the ISMS.`,
            source,
            benefit: "Reduces risk and strengthens control effectiveness.",
            outcome:
              status === "implemented"
                ? "Rolled out; click-rate down to 4%."
                : null,
            ownerRole: "ISMS Manager",
            priority,
            status,
            targetDate: at(targetOff),
            completedAt: status === "implemented" ? at(targetOff) : null,
          },
        });
      }
      return rows.length;
    },
  );

  // ── ISMS change log (6.3) ──
  await seedIfEmpty(
    "changes",
    () => prisma.isoChange.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        ["Migrate email to Microsoft 365", "technology", "implemented", -30],
        ["Introduce a new sub-processor (Datadog)", "process", "approved", 20],
        ["Expand ISMS scope to a second region", "scope", "assessed", 60],
      ] as const;
      for (const [title, changeType, status, targetOff] of rows) {
        await prisma.isoChange.create({
          data: {
            orgId: ORG,
            title,
            description: `${title} — planned change to the ISMS.`,
            reason: "Business growth / risk reduction.",
            impact:
              "Impact on risk, controls and scope assessed prior to approval.",
            changeType,
            ownerRole: "Head of IT",
            status,
            controlCodes: ["A.8.32"],
            targetDate: at(targetOff),
            implementedAt: status === "implemented" ? at(targetOff) : null,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Competence (7.2) ──
  await seedIfEmpty(
    "competence",
    () => prisma.isoCompetence.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        ["CISO", "A. Sharma", "certification", "met"],
        ["ISMS Manager", "R. Iyer", "training", "met"],
        ["SecOps Lead", "S. Nair", "experience", "in_progress"],
        ["Internal auditor", "P. Rao", "training", "gap"],
      ] as const;
      for (const [roleTitle, personName, evidenceType, status] of rows) {
        await prisma.isoCompetence.create({
          data: {
            orgId: ORG,
            roleTitle,
            personName,
            requiredCompetence: `Competence required for ${roleTitle} to perform ISMS duties effectively.`,
            evidenceType,
            evidenceRef:
              status === "met" ? "Certificate / training record on file" : null,
            status,
            acquiredAt: status === "met" ? at(-120) : null,
            nextReviewDate: at(180),
            controlCodes: ["A.6.3"],
          },
        });
      }
      return rows.length;
    },
  );

  // ── Communication (7.4) ──
  await seedIfEmpty(
    "communications",
    () => prisma.isoCommunication.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Monthly security bulletin",
          "internal",
          "All staff",
          "Email",
          "monthly",
          -10,
        ],
        [
          "Quarterly ISMS update to the Board",
          "internal",
          "Board",
          "Town-hall",
          "quarterly",
          -40,
        ],
        [
          "Breach notification procedure",
          "both",
          "Customers / regulators",
          "Email",
          "event_driven",
          -200,
        ],
        [
          "Supplier security expectations",
          "external",
          "Suppliers",
          "Email",
          "annual",
          -90,
        ],
      ] as const;
      for (const [
        topic,
        direction,
        audience,
        channel,
        cadence,
        lastOff,
      ] of rows) {
        await prisma.isoCommunication.create({
          data: {
            orgId: ORG,
            topic,
            direction,
            audience,
            channel,
            cadence,
            ownerRole: "ISMS Manager",
            lastCommunicatedAt: at(lastOff),
            controlCodes: ["A.5.1"],
            status: "active",
          },
        });
      }
      return rows.length;
    },
  );

  // ── Awareness programme (7.3) ──
  await seedIfEmpty(
    "awareness activities",
    () => prisma.isoAwarenessActivity.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Annual security awareness training",
          "All staff",
          "e-learning",
          "annual",
          120,
          115,
          -30,
        ],
        [
          "New-joiner security induction",
          "New joiners",
          "briefing",
          "onboarding",
          14,
          14,
          -5,
        ],
        [
          "Quarterly phishing simulation",
          "All staff",
          "simulation",
          "quarterly",
          120,
          118,
          -20,
        ],
      ] as const;
      for (const [
        topic,
        audience,
        method,
        cadence,
        audienceSize,
        completedCount,
        lastOff,
      ] of rows) {
        await prisma.isoAwarenessActivity.create({
          data: {
            orgId: ORG,
            topic,
            audience,
            method,
            cadence,
            coversPolicy: true,
            coversContribution: true,
            coversImplications: true,
            audienceSize,
            completedCount,
            ownerRole: "HR Lead",
            lastDeliveredAt: at(lastOff),
            controlCodes: ["A.6.3"],
            status: "active",
          },
        });
      }
      return rows.length;
    },
  );

  // ── Remediation backlog (10.1 board) ──
  await seedIfEmpty(
    "remediation tasks",
    () => prisma.isoRemediationTask.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        [
          "Document the secure-development policy",
          "soa_gap",
          "A.8.25",
          "high",
          "in_progress",
          20,
        ],
        [
          "Close Stage 2 finding on key management",
          "stage2",
          "A.8.24",
          "high",
          "todo",
          30,
        ],
        [
          "Add MFA to the last legacy admin console",
          "manual",
          "A.8.5",
          "medium",
          "in_progress",
          14,
        ],
        [
          "Retire shared service account",
          "nonconformity",
          "A.5.16",
          "medium",
          "done",
          -10,
        ],
      ] as const;
      for (const [
        title,
        source,
        controlCode,
        priority,
        status,
        dueOff,
      ] of rows) {
        await prisma.isoRemediationTask.create({
          data: {
            orgId: ORG,
            title,
            detail: `${title} — tracked to closure on the remediation board.`,
            source,
            sourceRef: controlCode,
            controlCode,
            ownerRole: "SecOps Lead",
            priority,
            status,
            dueDate: at(dueOff),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Policy library (5.1 / 5.2) — a few approved policies ──
  await seedIfEmpty(
    "policy documents",
    () => prisma.isoPolicyDocument.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        ["isms_policy", "Information Security Policy"],
        ["access_control", "Access Control Policy"],
        ["acceptable_use", "Acceptable Use Policy"],
        ["classification", "Information Classification Policy"],
        ["supplier_security", "Supplier Security Policy"],
      ] as const;
      for (const [policyKey, title] of rows) {
        await prisma.isoPolicyDocument.create({
          data: {
            orgId: ORG,
            policyKey,
            title,
            source: "generated",
            status: "approved",
            version: 2,
            content: `# ${title}\n\nApproved policy maintained under the ISMS (clause 5.2).`,
            generatedMode: "rule",
            ownerName: "A. Sharma (CISO)",
            reviewDueAt: at(320),
          },
        });
      }
      return rows.length;
    },
  );

  // ── Internal audit programme + audits + findings (9.2) ──
  await seedIfEmpty(
    "audit programme",
    () => prisma.isoAuditProgram.count({ where: { orgId: ORG } }),
    async () => {
      const year = new Date().getUTCFullYear();
      const program = await prisma.isoAuditProgram.create({
        data: {
          orgId: ORG,
          year,
          objective:
            "Risk-based internal audit programme covering the full ISMS (clauses 4–10 and Annex A) across the year.",
        },
      });
      const closed = await prisma.isoAudit.create({
        data: {
          orgId: ORG,
          programId: program.id,
          title: "H1 ISMS internal audit",
          scope: "Clauses 4–10 and Annex A organizational + people controls.",
          criteria: "ISO/IEC 27001:2022, ISMS policies and procedures.",
          auditorName: "P. Rao (internal)",
          scheduledDate: at(-70),
          status: "closed",
          closedAt: at(-55),
        },
      });
      await prisma.isoAudit.create({
        data: {
          orgId: ORG,
          programId: program.id,
          title: "H2 ISMS internal audit",
          scope:
            "Annex A technological controls + risk treatment effectiveness.",
          criteria: "ISO/IEC 27001:2022, SoA and risk treatment plan.",
          auditorName: "P. Rao (internal)",
          scheduledDate: at(40),
          status: "planned",
        },
      });
      await prisma.isoAuditFinding.createMany({
        data: [
          {
            auditId: closed.id,
            controlCode: "A.8.24",
            type: "minor",
            description: "Key-management procedure not fully documented.",
            correction: "Drafted the cryptographic key-management procedure.",
            rootCause: "Procedure deferred during cloud migration.",
            action: "Approve and publish; train owners.",
            ownerRole: "SecOps Lead",
            dueDate: at(15),
            status: "in_progress",
          },
          {
            auditId: closed.id,
            controlCode: "A.5.1",
            type: "observation",
            description: "Policy review dates approaching for two policies.",
            ownerRole: "ISMS Manager",
            status: "open",
          },
          {
            auditId: closed.id,
            controlCode: "A.6.3",
            type: "minor",
            description: "Two new joiners pending induction completion.",
            correction: "Scheduled induction sessions.",
            action: "Complete and record.",
            ownerRole: "HR Lead",
            dueDate: at(-3),
            status: "verified",
            verifiedAt: at(-2),
          },
        ],
      });
      return 1;
    },
  );

  // ── Management review (9.3) + outputs ──
  await seedIfEmpty(
    "management reviews",
    () => prisma.isoManagementReview.count({ where: { orgId: ORG } }),
    async () => {
      const review = await prisma.isoManagementReview.create({
        data: {
          orgId: ORG,
          heldOn: at(-35),
          attendees: "CEO, CISO, ISMS Manager, Head of IT, DPO",
          inputs: {
            prior_actions: true,
            external_internal: true,
            nonconformities: true,
            monitoring: true,
            audit_results: true,
            objectives: true,
            interested_parties: true,
            risk_status: true,
            improvement: true,
          },
        },
      });
      await prisma.isoReviewItem.createMany({
        data: [
          {
            reviewId: review.id,
            kind: "decision",
            text: "ISMS remains suitable, adequate and effective; continue to surveillance.",
            ownerRole: "CISO",
            status: "done",
          },
          {
            reviewId: review.id,
            kind: "action",
            text: "Fund the central secrets vault rollout.",
            ownerRole: "Head of IT",
            dueDate: at(45),
            status: "in_progress",
          },
          {
            reviewId: review.id,
            kind: "action",
            text: "Close the key-management documentation gap.",
            ownerRole: "SecOps Lead",
            dueDate: at(15),
            status: "open",
          },
        ],
      });
      return 1;
    },
  );

  // ── Recurring obligations (calendar), one overdue ──
  await seedIfEmpty(
    "obligations",
    () => prisma.isoObligation.count({ where: { orgId: ORG } }),
    async () => {
      const rows = [
        ["surveillance", "Year-1 surveillance audit", "annual", 95, "upcoming"],
        ["risk_review", "Quarterly risk review", "adhoc", 12, "upcoming"],
        ["internal_audit_due", "H2 internal audit", "annual", 40, "upcoming"],
        [
          "mgmt_review_due",
          "Half-year management review",
          "adhoc",
          -8,
          "overdue",
        ],
      ] as const;
      for (const [type, title, cadence, dueOff, status] of rows) {
        await prisma.isoObligation.create({
          data: {
            orgId: ORG,
            type,
            title,
            ownerRole: "ISMS Manager",
            dueDate: at(dueOff),
            cadence,
            status,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Certification lifecycle (in surveillance) ──
  await prisma.isoCertification.upsert({
    where: { orgId: ORG },
    update: {},
    create: {
      orgId: ORG,
      stage: "surveillance",
      certBody: "BSI Group",
      leadAuditor: "J. Mendes",
      auditCycle: `${new Date().getUTCFullYear() - 1}–${new Date().getUTCFullYear() + 2} (3-yr)`,
      certNumber: "IS 762341",
      certifiedAt: at(-180),
      expiresAt: at(900),
      nextAuditDate: at(95),
    },
  });
  console.log("  certification: upserted (surveillance)");

  console.log("Done.");
}

main().finally(() => prisma.$disconnect());
