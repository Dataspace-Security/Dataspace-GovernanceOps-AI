// One-off: give the Dataspace Demo org (seed-org-demo) populated SEBI CSCRF
// registers behind its already-scored posture (readiness 90 / CCI 92) — VAPT,
// cyber audit, submissions, CCI filings + Annexure-K workbook, supply chain,
// exceptions, SOC efficacy, the policy register, the obligation tracker and the
// scope-of-audit asset inventory. Everything the SEBI pages, the compliance
// calendar and the NSE/BSE upload pack read now has real numbers. A few items
// are deliberately left overdue/due-soon so alerts and the calendar aren't
// uniformly green.
//
// Idempotent: each register is seeded only when empty for the org, so re-running
// is safe. Acme (seed-org-acme) is left untouched — e2e relies on it.
// Run: set -a; source .env; set +a; npx tsx scripts/seed-demo-sebi-registers.ts
import {
  Criticality,
  EvidenceKind,
  PolicyDocSource,
  PolicyDocStatus,
  SebiCciFilingMethod,
  SebiCciFilingStatus,
  SebiCyberAuditStatus,
  SebiExceptionCategory,
  SebiExceptionSource,
  SebiReportingAuthority,
  SebiScopeLocationType,
  SebiSocReviewStatus,
  SebiSocType,
  SebiSubmissionKind,
  SebiSubmissionStatus,
  SebiSupplyChainKind,
  SebiVaptStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { cciBand } from "../src/lib/sebi/cci";
import { SEBI_POLICY_CATALOG } from "../src/content/sebi-policy-catalog";

const ORG = "seed-org-demo";
const DAY = 86_400_000;
const at = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY);

// The demo org is an MII (SebiProfile.reCategory = "mii"), so every cadence and
// authority below follows the MII column of the circular: VAPT and cyber audit
// twice a year, CCI half-yearly by third-party assessment, SOC efficacy
// half-yearly, and SEBI itself as the reporting authority (Tables 17/23).
const AUTHORITY = SebiReportingAuthority.sebi;

// Clearly fictional third parties — never a real CERT-In empanelled auditor.
const AUDITOR = "Demo Assurance Labs (sample data)";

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
  const org = await prisma.organization.findUnique({
    where: { id: ORG },
    select: { id: true, name: true },
  });
  if (!org) {
    console.error(
      `Org "${ORG}" not found — run \`npm run db:seed\` first, then re-run this script.`,
    );
    process.exitCode = 1;
    return;
  }
  console.log(`Seeding SEBI CSCRF registers for ${org.name} (${ORG})…`);

  // ── VAPT register (DE.CM.S5 / §4.3, Table 19) ──
  // H1 fully closed and revalidated; H2 reported with closure due soon; next
  // cycle still planned.
  await seedIfEmpty(
    "VAPT engagements",
    () => prisma.sebiVaptEngagement.count({ where: { orgId: ORG } }),
    async () => {
      await prisma.sebiVaptEngagement.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2026-27 H1 VAPT",
          auditorName: AUDITOR,
          periodOfAudit: "H1 FY2026-27 (demo data)",
          scopeTypes: [
            "va_infrastructure",
            "va_applications",
            "external_pt",
            "api_security",
            "cloud",
            "configuration_audit",
          ],
          status: SebiVaptStatus.closed,
          completedAt: at(-210),
          itCommitteeApprovedAt: at(-200),
          reportSubmittedAt: at(-195),
          revalidatedAt: at(-70),
          identifiedCritical: 2,
          identifiedHigh: 6,
          identifiedMedium: 14,
          identifiedLow: 21,
          openCritical: 0,
          openHigh: 0,
          openMedium: 0,
          openLow: 0,
          notes:
            "Demo data. All observations closed and revalidated within the Table-19 windows.",
        },
      });
      // Closure clock (report + 90d) lands ~12 days out → "due soon" on the
      // register and in the calendar.
      await prisma.sebiVaptEngagement.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2026-27 H2 VAPT",
          auditorName: AUDITOR,
          periodOfAudit: "H2 FY2026-27 (demo data)",
          scopeTypes: [
            "va_infrastructure",
            "va_applications",
            "external_pt",
            "network_segmentation",
            "mobile_app",
            "os_db_assessment",
          ],
          status: SebiVaptStatus.closure_in_progress,
          completedAt: at(-100),
          itCommitteeApprovedAt: at(-85),
          reportSubmittedAt: at(-78),
          revalidatedAt: null,
          identifiedCritical: 1,
          identifiedHigh: 5,
          identifiedMedium: 12,
          identifiedLow: 18,
          openCritical: 0,
          openHigh: 2,
          openMedium: 5,
          openLow: 9,
          notes:
            "Demo data. Critical fixed; remaining high/medium observations tracked to the board-approved closure date.",
        },
      });
      await prisma.sebiVaptEngagement.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2027-28 H1 VAPT",
          auditorName: AUDITOR,
          periodOfAudit: "H1 FY2027-28 (demo data)",
          scopeTypes: ["va_infrastructure", "va_applications", "external_pt"],
          status: SebiVaptStatus.planned,
          notes: "Demo data. Scoping with the empanelled auditor in progress.",
        },
      });
      return 3;
    },
  );

  // ── Cyber-audit workflow (§4.4 / Annexure-B, Table 22) ──
  // H1 closed; H2 reported and closed out but its follow-on audit has slipped
  // (the one deliberate overdue statutory deadline); next cycle planned.
  await seedIfEmpty(
    "cyber audits",
    () => prisma.sebiCyberAudit.count({ where: { orgId: ORG } }),
    async () => {
      await prisma.sebiCyberAudit.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2026-27 H1 CSCRF cyber audit",
          auditorName: AUDITOR,
          periodOfAudit: "Apr–Sep FY2026-27 (demo data)",
          status: SebiCyberAuditStatus.closed,
          criticalSystemsCovered: 24,
          criticalSystemsTotal: 24,
          nonCriticalSampled: 15,
          nonCriticalTotal: 58,
          completedAt: at(-200),
          itCommitteeApprovedAt: at(-190),
          reportSubmittedAt: at(-185),
          mdCeoDeclaredAt: at(-180),
          followOnAuditAt: at(-55),
          identifiedCritical: 1,
          identifiedHigh: 4,
          identifiedMedium: 9,
          identifiedLow: 12,
          openCritical: 0,
          openHigh: 0,
          openMedium: 0,
          openLow: 0,
          notes:
            "Demo data. 100% critical-system coverage with a 26% non-critical sample; all observations closed.",
        },
      });
      await prisma.sebiCyberAudit.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2026-27 H2 CSCRF cyber audit",
          auditorName: AUDITOR,
          periodOfAudit: "Oct–Mar FY2026-27 (demo data)",
          status: SebiCyberAuditStatus.report_submitted,
          criticalSystemsCovered: 24,
          criticalSystemsTotal: 24,
          nonCriticalSampled: 16,
          nonCriticalTotal: 60,
          completedAt: at(-165),
          itCommitteeApprovedAt: at(-155),
          reportSubmittedAt: at(-150),
          mdCeoDeclaredAt: at(-145),
          followOnAuditAt: null,
          identifiedCritical: 0,
          identifiedHigh: 3,
          identifiedMedium: 8,
          identifiedLow: 15,
          openCritical: 0,
          openHigh: 0,
          openMedium: 0,
          openLow: 0,
          notes:
            "Demo data. Observations closed, but the Table-22 follow-on audit (≤5 months of completion) has not been booked — deliberately overdue so the register and calendar show a live escalation.",
        },
      });
      await prisma.sebiCyberAudit.create({
        data: {
          orgId: ORG,
          title: "DEMO — FY2027-28 H1 CSCRF cyber audit",
          auditorName: AUDITOR,
          periodOfAudit: "Apr–Sep FY2027-28 (demo data)",
          status: SebiCyberAuditStatus.planned,
          criticalSystemsCovered: 0,
          criticalSystemsTotal: 26,
          nonCriticalSampled: 0,
          nonCriticalTotal: 62,
          notes: "Demo data. Engagement letter with the auditor pending.",
        },
      });
      return 3;
    },
  );

  // ── Submission tracker (Tables 17 / 22-23) — one lapsed filing ──
  await seedIfEmpty(
    "submissions",
    () => prisma.sebiSubmission.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        kind: SebiSubmissionKind;
        periodLabel: string;
        status: SebiSubmissionStatus;
        dueOff: number;
        submittedOff: number | null;
        ack: string | null;
        notes: string | null;
      }[] = [
        {
          kind: SebiSubmissionKind.vapt_report,
          periodLabel: "H1 FY2026-27",
          status: SebiSubmissionStatus.acknowledged,
          dueOff: -180,
          submittedOff: -195,
          ack: "DEMO-ACK-VAPT-H1-0001",
          notes: null,
        },
        {
          kind: SebiSubmissionKind.cyber_audit_report,
          periodLabel: "H1 FY2026-27",
          status: SebiSubmissionStatus.acknowledged,
          dueOff: -170,
          submittedOff: -185,
          ack: "DEMO-ACK-AUDIT-H1-0002",
          notes: null,
        },
        {
          kind: SebiSubmissionKind.cci,
          periodLabel: "H1 FY2026-27",
          status: SebiSubmissionStatus.acknowledged,
          dueOff: -150,
          submittedOff: -160,
          ack: "DEMO-ACK-CCI-H1-0003",
          notes: null,
        },
        {
          kind: SebiSubmissionKind.mdceo_declaration,
          periodLabel: "FY2026-27",
          status: SebiSubmissionStatus.submitted,
          dueOff: -140,
          submittedOff: -145,
          ack: null,
          notes: "Demo data. Annexure-B declaration signed by the MD/CEO.",
        },
        {
          kind: SebiSubmissionKind.quarterly_threat_intel,
          periodLabel: "Q1 FY2026-27",
          status: SebiSubmissionStatus.acknowledged,
          dueOff: -120,
          submittedOff: -125,
          ack: "DEMO-ACK-TI-Q1-0004",
          notes: null,
        },
        {
          kind: SebiSubmissionKind.cyber_audit_report,
          periodLabel: "H2 FY2026-27",
          status: SebiSubmissionStatus.submitted,
          dueOff: -135,
          submittedOff: -150,
          ack: null,
          notes: null,
        },
        {
          kind: SebiSubmissionKind.quarterly_threat_intel,
          periodLabel: "Q2 FY2026-27",
          status: SebiSubmissionStatus.submitted,
          dueOff: -30,
          submittedOff: -33,
          ack: null,
          notes: null,
        },
        {
          kind: SebiSubmissionKind.exception_report,
          periodLabel: "H2 FY2026-27",
          status: SebiSubmissionStatus.pending,
          dueOff: -6,
          submittedOff: null,
          ack: null,
          notes:
            "Demo data. Deliberately left lapsed so the overdue-submission escalation has something to show.",
        },
        {
          kind: SebiSubmissionKind.vapt_report,
          periodLabel: "H2 FY2026-27",
          status: SebiSubmissionStatus.pending,
          dueOff: 12,
          submittedOff: null,
          ack: null,
          notes: null,
        },
        {
          kind: SebiSubmissionKind.quarterly_threat_intel,
          periodLabel: "Q3 FY2026-27",
          status: SebiSubmissionStatus.pending,
          dueOff: 25,
          submittedOff: null,
          ack: null,
          notes: null,
        },
        {
          kind: SebiSubmissionKind.cci,
          periodLabel: "H2 FY2026-27",
          status: SebiSubmissionStatus.pending,
          dueOff: 40,
          submittedOff: null,
          ack: null,
          notes: null,
        },
      ];
      for (const r of rows) {
        await prisma.sebiSubmission.create({
          data: {
            orgId: ORG,
            kind: r.kind,
            periodLabel: r.periodLabel,
            reportingAuthority: AUTHORITY,
            status: r.status,
            dueAt: at(r.dueOff),
            submittedAt: r.submittedOff === null ? null : at(r.submittedOff),
            acknowledgementRef: r.ack,
            notes: r.notes,
          },
        });
      }
      return rows.length;
    },
  );

  // ── CCI filing lifecycle (Annexure-K) — MIIs file half-yearly, third-party ──
  // Newest-first on the register, so the latest recorded index (92) is the one
  // the KPI shows and it matches the assessment-derived CCI on the workspace.
  await seedIfEmpty(
    "CCI filings",
    () => prisma.sebiCciFiling.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        periodLabel: string;
        status: SebiCciFilingStatus;
        indexValue: number | null;
        assessedOff: number | null;
        approvedOff: number | null;
        submittedOff: number | null;
        notes: string | null;
      }[] = [
        {
          periodLabel: "H1 FY2026-27",
          status: SebiCciFilingStatus.submitted,
          indexValue: 89,
          assessedOff: -175,
          approvedOff: -168,
          submittedOff: -160,
          notes: "Demo data. Third-party assessed and filed.",
        },
        {
          periodLabel: "H2 FY2026-27",
          status: SebiCciFilingStatus.it_committee_approved,
          indexValue: 92,
          assessedOff: -20,
          approvedOff: -8,
          submittedOff: null,
          notes:
            "Demo data. Approved by the IT Committee; filing window still open.",
        },
        {
          periodLabel: "H1 FY2027-28",
          status: SebiCciFilingStatus.planned,
          indexValue: null,
          assessedOff: null,
          approvedOff: null,
          submittedOff: null,
          notes: "Demo data. Assessor engagement being renewed.",
        },
      ];
      for (const r of rows) {
        await prisma.sebiCciFiling.create({
          data: {
            orgId: ORG,
            periodLabel: r.periodLabel,
            method: SebiCciFilingMethod.third_party,
            status: r.status,
            indexValue: r.indexValue,
            band: r.indexValue === null ? null : cciBand(r.indexValue).key,
            assessedAt: r.assessedOff === null ? null : at(r.assessedOff),
            itCommitteeApprovedAt:
              r.approvedOff === null ? null : at(r.approvedOff),
            submittedAt: r.submittedOff === null ? null : at(r.submittedOff),
            reportingAuthority: AUTHORITY,
            notes: r.notes,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Annexure-K measured workbook (23 official parameters) ──
  // Tuned so computeCciFromMeasures lands on 92 — the same index the assessment
  // reports, so the workbook, the filing and the workspace KPI all agree.
  await seedIfEmpty(
    "CCI measurements",
    () => prisma.sebiCciMeasurement.count({ where: { orgId: ORG } }),
    async () => {
      const measured: [string, number][] = [
        ["Security Budget Measure", 9.2],
        ["Vulnerability Measure", 94],
        ["Security Training Measure", 98],
        ["Remote Access Control Measure", 100],
        ["Audit Record Review Measure", 100],
        ["Configuration Changes Measure", 94],
        ["Contingency Plan Testing Measure", 92],
        ["User Accounts Measure", 96],
        ["Incident Response Measure", 100],
        ["Maintenance Measure", 88],
        ["Media Sanitization Measure", 100],
        ["Physical Security Incidents Measure", 1],
        ["Planning Measure", 100],
        ["Personnel Security Screening Measure", 100],
        ["Risk Assessment Measure", 86],
        ["Service Acquisition Contract Measure", 90],
        ["System and Communication Protection Measure", 95],
        ["Risk Management", 88],
        ["Critical Assets Identified", 47],
        ["CSK Events", 82],
        ["Cybersecurity Policy Document", 100],
        ["SOC efficacy", 87],
        ["Automated compliance with CSCRF", 76],
      ];
      for (const [measureId, measuredPercent] of measured) {
        await prisma.sebiCciMeasurement.create({
          data: { orgId: ORG, measureId, measuredPercent },
        });
      }
      return measured.length;
    },
  );

  // ── Supply-chain / SBOM register (GV.SC) — one critical without an SBOM ──
  await seedIfEmpty(
    "supply-chain entries",
    () => prisma.sebiSupplyChainEntry.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        name: string;
        kind: SebiSupplyChainKind;
        critical: boolean;
        sbom: string | null;
        concentration: boolean;
        reviewedOff: number;
        notes: string;
      }[] = [
        {
          name: "Demo Clearing Systems Pvt Ltd",
          kind: SebiSupplyChainKind.vendor,
          critical: true,
          sbom: "DEMO-SBOM-2026-001",
          concentration: true,
          reviewedOff: -40,
          notes: "Demo data. Core clearing interface; single-supplier exposure.",
        },
        {
          name: "Demo Cloud Infrastructure (ap-south)",
          kind: SebiSupplyChainKind.vendor,
          critical: true,
          sbom: "DEMO-SBOM-2026-002",
          concentration: true,
          reviewedOff: -25,
          notes: "Demo data. Hosts the primary and DR estate.",
        },
        {
          name: "Demo Market Data Feed Co",
          kind: SebiSupplyChainKind.vendor,
          critical: true,
          sbom: "DEMO-SBOM-2026-003",
          concentration: false,
          reviewedOff: -60,
          notes: "Demo data. Dual-sourced feed with automatic failover.",
        },
        {
          name: "Demo Managed SOC Services",
          kind: SebiSupplyChainKind.vendor,
          critical: true,
          sbom: "DEMO-SBOM-2026-004",
          concentration: false,
          reviewedOff: -15,
          notes: "Demo data. Market SOC arm of the hybrid SOC model.",
        },
        {
          name: "Demo Colocation Facility (Mumbai)",
          kind: SebiSupplyChainKind.vendor,
          critical: true,
          sbom: "DEMO-SBOM-2026-005",
          concentration: true,
          reviewedOff: -70,
          notes: "Demo data. Near-site colocation for the trading estate.",
        },
        {
          name: "Demo Trading Engine Suite",
          kind: SebiSupplyChainKind.software,
          critical: true,
          sbom: "DEMO-SBOM-2026-006",
          concentration: false,
          reviewedOff: -35,
          notes: "Demo data. SBOM refreshed at every major release.",
        },
        {
          name: "Demo Surveillance Analytics Platform",
          kind: SebiSupplyChainKind.software,
          critical: true,
          sbom: null,
          concentration: false,
          reviewedOff: -200,
          notes:
            "Demo data. SBOM not yet obtained and the third-party review has lapsed — deliberately left open so GV.SC.S5 coverage is below 100%.",
        },
        {
          name: "Demo Endpoint Protection Agent",
          kind: SebiSupplyChainKind.software,
          critical: false,
          sbom: "DEMO-SBOM-2026-007",
          concentration: false,
          reviewedOff: -50,
          notes: "Demo data. Corporate endpoint fleet.",
        },
        {
          name: "Demo Payroll SaaS",
          kind: SebiSupplyChainKind.vendor,
          critical: false,
          sbom: null,
          concentration: false,
          reviewedOff: -90,
          notes: "Demo data. Non-core; no CSCRF-critical activity.",
        },
        {
          name: "Demo Helpdesk Ticketing",
          kind: SebiSupplyChainKind.software,
          critical: false,
          sbom: null,
          concentration: false,
          reviewedOff: -120,
          notes: "Demo data. Internal support tooling.",
        },
      ];
      for (const r of rows) {
        await prisma.sebiSupplyChainEntry.create({
          data: {
            orgId: ORG,
            name: r.name,
            kind: r.kind,
            critical: r.critical,
            sbomObtained: r.sbom !== null,
            sbomRef: r.sbom,
            concentrationRisk: r.concentration,
            lastReviewedAt: at(r.reviewedOff),
            notes: r.notes,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Exception register (§4.4 / Box Item 2, Table 20) ──
  // Four open (one past its board-approved timeline, one not yet approved) and
  // two closed, so every filter on the register returns rows.
  await seedIfEmpty(
    "exceptions",
    () => prisma.sebiException.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        title: string;
        source: SebiExceptionSource;
        category: SebiExceptionCategory;
        standardCode: string;
        riskRating: string;
        boardApproved: boolean;
        timelineOff: number | null;
        closed: boolean;
        description: string;
      }[] = [
        {
          title: "MFA not enforced on two legacy admin consoles",
          source: SebiExceptionSource.cyber_audit,
          category: SebiExceptionCategory.absence_of_control,
          standardCode: "PR.AA.S12",
          riskRating: "high",
          boardApproved: true,
          timelineOff: 35,
          closed: false,
          description:
            "Demo data. Two internal admin consoles still authenticate with a password only; migration to the central MFA broker is funded and scheduled.",
        },
        {
          title: "Data-at-rest encryption partially applied on an archival store",
          source: SebiExceptionSource.vapt,
          category: SebiExceptionCategory.control_with_exceptions,
          standardCode: "PR.DS.S3",
          riskRating: "medium",
          boardApproved: true,
          timelineOff: -9,
          closed: false,
          description:
            "Demo data. Deliberately past its board-approved closure date so the overdue-exception counter is non-zero.",
        },
        {
          title: "Newly onboarded assets not inventoried within the SLA",
          source: SebiExceptionSource.cyber_audit,
          category: SebiExceptionCategory.inconsistently_implemented,
          standardCode: "ID.AM.S1",
          riskRating: "medium",
          boardApproved: true,
          timelineOff: 60,
          closed: false,
          description:
            "Demo data. The inventory exists and is maintained, but assets onboarded during the last quarter were registered late.",
        },
        {
          title: "Privileged-access review evidence missing for one quarter",
          source: SebiExceptionSource.cyber_audit,
          category: SebiExceptionCategory.inconsistently_implemented,
          standardCode: "PR.AA.S7",
          riskRating: "medium",
          boardApproved: false,
          timelineOff: null,
          closed: false,
          description:
            "Demo data. The review was performed but the sign-off record was not retained; awaiting IT Committee approval of a closure timeline.",
        },
        {
          title: "Patch compliance below threshold on non-critical servers",
          source: SebiExceptionSource.cyber_audit,
          category: SebiExceptionCategory.control_with_exceptions,
          standardCode: "PR.MA.S3",
          riskRating: "low",
          boardApproved: true,
          timelineOff: -120,
          closed: true,
          description:
            "Demo data. Closed — the non-critical fleet is now on the automated patch baseline.",
        },
        {
          title: "SIEM integration missing for one critical system",
          source: SebiExceptionSource.vapt,
          category: SebiExceptionCategory.absence_of_control,
          standardCode: "DE.CM.S1",
          riskRating: "high",
          boardApproved: true,
          timelineOff: -150,
          closed: true,
          description:
            "Demo data. Closed — the system now forwards logs to the SIEM with alerting in place.",
        },
      ];
      for (const r of rows) {
        await prisma.sebiException.create({
          data: {
            orgId: ORG,
            source: r.source,
            category: r.category,
            standardCode: r.standardCode,
            title: r.title,
            description: r.description,
            riskRating: r.riskRating,
            boardApproved: r.boardApproved,
            approvedTimeline:
              r.timelineOff === null ? null : at(r.timelineOff),
            closed: r.closed,
          },
        });
      }
      return rows.length;
    },
  );

  // ── SOC functional-efficacy reviews (Annexure-N) — half-yearly for an MII ──
  // Newest-first, so the latest efficacy (87%) matches the CCI workbook's
  // "SOC efficacy" parameter.
  await seedIfEmpty(
    "SOC efficacy reviews",
    () => prisma.sebiSocEfficacyReview.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        periodLabel: string;
        status: SebiSocReviewStatus;
        efficacy: number | null;
        reviewedOff: number | null;
        submittedOff: number | null;
        reportRef: string | null;
        notes: string;
      }[] = [
        {
          periodLabel: "H1 FY2026-27",
          status: SebiSocReviewStatus.submitted,
          efficacy: 84,
          reviewedOff: -170,
          submittedOff: -160,
          reportRef: "DEMO-SOC-EFF-H1-2026",
          notes: "Demo data. Baseline Annexure-N measurement.",
        },
        {
          periodLabel: "H2 FY2026-27",
          status: SebiSocReviewStatus.reviewed,
          efficacy: 87,
          reviewedOff: -18,
          submittedOff: null,
          reportRef: "DEMO-SOC-EFF-H2-2026",
          notes:
            "Demo data. Measured and improving; submission to the authority still pending.",
        },
        {
          periodLabel: "H1 FY2027-28",
          status: SebiSocReviewStatus.planned,
          efficacy: null,
          reviewedOff: null,
          submittedOff: null,
          reportRef: null,
          notes: "Demo data. Next half-yearly review scheduled.",
        },
      ];
      for (const r of rows) {
        await prisma.sebiSocEfficacyReview.create({
          data: {
            orgId: ORG,
            periodLabel: r.periodLabel,
            socType: SebiSocType.hybrid,
            status: r.status,
            efficacyPercent: r.efficacy,
            reviewedAt: r.reviewedOff === null ? null : at(r.reviewedOff),
            submittedAt: r.submittedOff === null ? null : at(r.submittedOff),
            reportRef: r.reportRef,
            notes: r.notes,
          },
        });
      }
      return rows.length;
    },
  );

  // ── Policy register (S44) — 17 of the 20 catalog policies produced ──
  // The three left unproduced keep register coverage honestly below 100%; two
  // of the produced ones are past their review date.
  await seedIfEmpty(
    "policy documents",
    () => prisma.sebiPolicyDocument.count({ where: { orgId: ORG } }),
    async () => {
      const notProduced = new Set([
        "secure_sdlc_policy",
        "data_retention_disposal_policy",
        "awareness_training_policy",
      ]);
      const reviewOverdue = new Set(["log_management_policy", "audit_policy"]);
      const inReview = new Set(["ccmp", "network_security_policy"]);
      const needsUpdate = new Set(["asset_management_policy"]);

      let made = 0;
      for (const entry of SEBI_POLICY_CATALOG) {
        if (notProduced.has(entry.key)) continue;
        const status = inReview.has(entry.key)
          ? PolicyDocStatus.in_review
          : needsUpdate.has(entry.key)
            ? PolicyDocStatus.needs_update
            : PolicyDocStatus.approved;
        await prisma.sebiPolicyDocument.create({
          data: {
            orgId: ORG,
            policyKey: entry.key,
            title: entry.title,
            source: PolicyDocSource.generated,
            status,
            version: status === PolicyDocStatus.approved ? 2 : 1,
            content: `# ${entry.title}\n\n${entry.purpose}\n\nDemo document seeded for the Dataspace Demo org. CSCRF mandate: ${entry.mandatedBy.join(", ")}. Review cadence: ${entry.reviewCadence}\n\nDisclaimer: This is a generated draft, not legal advice.`,
            generatedMode: "rule",
            ownerName: "Designated Officer (demo)",
            reviewDueAt: reviewOverdue.has(entry.key) ? at(-22) : at(300),
          },
        });
        made++;
      }
      return made;
    },
  );

  // ── Obligation tracker (S40-10) — one overdue, three due soon ──
  // Keys and cadences come from SEBI_OBLIGATIONS scoped to the MII category;
  // the offsets below are chosen against each cadence interval so the register
  // shows a realistic spread rather than a wall of green.
  await seedIfEmpty(
    "obligation records",
    () => prisma.sebiObligationRecord.count({ where: { orgId: ORG } }),
    async () => {
      const completed: [string, number][] = [
        ["cyber_audit", -200], // annual → ok
        ["vapt_major_release", -30], // per_release → event
        ["vapt_new_systems", -60], // event_driven → event
        ["revalidation_vapt", -70], // event_driven → event
        ["red_teaming", -160], // half_yearly → due soon
        ["cart", -5], // continuous → ongoing
        ["cyber_resilience_testing", -100], // half_yearly → ok
        ["backup_restore_test", -40], // quarterly → ok
        ["quarterly_threat_intel", -70], // quarterly → due soon
        ["patch_compliance_report", -95], // quarterly → OVERDUE
        ["soc_efficacy_annual", -160], // annual → ok
        ["soc_functional_efficacy", -18], // half_yearly → ok
        ["threat_hunting", -30], // quarterly → ok
        ["mdceo_declaration", -145], // annual → ok
        ["policy_review", -120], // annual → ok
        ["cci_self_assessment", -155], // half_yearly → due soon
        ["cert_in_incident_report", -25], // event_driven → event
      ];
      // Link evidence on the obligations an auditor asks about first. Links (not
      // files) so nothing has to exist in the evidence storage backend.
      const evidence = new Map<string, string>([
        ["cyber_audit", "FY2026-27 H1 cyber-audit certificate (demo)"],
        ["red_teaming", "H2 red-team exercise summary (demo)"],
        ["backup_restore_test", "Q4 offline-backup restore test log (demo)"],
        ["quarterly_threat_intel", "Q2 threat-intel filing receipt (demo)"],
        ["soc_functional_efficacy", "Annexure-N SOC efficacy workbook (demo)"],
      ]);

      for (const [obligationKey, off] of completed) {
        const record = await prisma.sebiObligationRecord.create({
          data: {
            orgId: ORG,
            obligationKey,
            lastCompletedAt: at(off),
            notes: "Demo data.",
          },
        });
        const label = evidence.get(obligationKey);
        if (label) {
          await prisma.sebiObligationEvidence.create({
            data: {
              recordId: record.id,
              kind: EvidenceKind.link,
              url: `https://demo.invalid/sebi-evidence/${obligationKey}`,
              fileName: label,
              note: "Demo placeholder link — not a real document.",
              uploadedBy: "Demo seed script",
              uploadedAt: at(off),
            },
          });
        }
      }
      return completed.length;
    },
  );

  // ── Scope of audit (S43) — SystemAsset drives the NSE/BSE SCOPE_OF_AUDIT
  // sheet and the SEBI company profile, and is empty for this org. ──
  await seedIfEmpty(
    "scope-of-audit assets",
    () => prisma.systemAsset.count({ where: { orgId: ORG } }),
    async () => {
      const rows: {
        name: string;
        owner: string;
        criticality: Criticality;
        scopeLocationType: SebiScopeLocationType;
        location: string;
        hostingType: string;
        dataTypes: string[];
        notes: string;
      }[] = [
        {
          name: "Demo Trading Platform (core)",
          owner: "Head of Trading Technology",
          criticality: Criticality.critical,
          scopeLocationType: SebiScopeLocationType.pdc,
          location: "Mumbai, Maharashtra",
          hostingType: "on_premise",
          dataTypes: ["trade_data", "client_identifiers"],
          notes: "Demo data. Primary data centre.",
        },
        {
          name: "Demo Clearing & Settlement Gateway",
          owner: "Head of Operations Technology",
          criticality: Criticality.critical,
          scopeLocationType: SebiScopeLocationType.pdc,
          location: "Mumbai, Maharashtra",
          hostingType: "on_premise",
          dataTypes: ["settlement_data", "financial_records"],
          notes: "Demo data. Interfaces with the clearing corporation.",
        },
        {
          name: "Demo Trading Platform (DR)",
          owner: "Head of Trading Technology",
          criticality: Criticality.critical,
          scopeLocationType: SebiScopeLocationType.dr,
          location: "Hyderabad, Telangana",
          hostingType: "on_premise",
          dataTypes: ["trade_data", "client_identifiers"],
          notes: "Demo data. Disaster-recovery site.",
        },
        {
          name: "Demo Matching Engine (near site)",
          owner: "Head of Trading Technology",
          criticality: Criticality.critical,
          scopeLocationType: SebiScopeLocationType.near_site,
          location: "Navi Mumbai, Maharashtra",
          hostingType: "on_premise",
          dataTypes: ["trade_data"],
          notes: "Demo data. Zero-data-loss near site.",
        },
        {
          name: "Demo Member Connectivity Racks",
          owner: "Head of Network Engineering",
          criticality: Criticality.high,
          scopeLocationType: SebiScopeLocationType.colocation,
          location: "Mumbai, Maharashtra",
          hostingType: "colocation",
          dataTypes: ["order_flow"],
          notes: "Demo data. Member colocation hall.",
        },
        {
          name: "Demo Surveillance Analytics",
          owner: "Head of Market Surveillance",
          criticality: Criticality.high,
          scopeLocationType: SebiScopeLocationType.cloud,
          location: "Cloud region ap-south (India)",
          hostingType: "cloud",
          dataTypes: ["trade_data", "alerts"],
          notes: "Demo data. Analytics workloads in the sovereign region.",
        },
        {
          name: "Demo Investor Portal",
          owner: "Head of Digital Channels",
          criticality: Criticality.high,
          scopeLocationType: SebiScopeLocationType.cloud,
          location: "Cloud region ap-south (India)",
          hostingType: "cloud",
          dataTypes: ["personal_data", "kyc_data"],
          notes: "Demo data. Internet-facing investor services.",
        },
        {
          name: "Demo KYC Verification Service",
          owner: "Head of Compliance Technology",
          criticality: Criticality.high,
          scopeLocationType: SebiScopeLocationType.third_party,
          location: "Vendor-managed facility, Pune",
          hostingType: "vendor_managed",
          dataTypes: ["personal_data", "kyc_data"],
          notes: "Demo data. Operated by a third-party processor.",
        },
        {
          name: "Demo Corporate IT & Email",
          owner: "Head of Corporate IT",
          criticality: Criticality.med,
          scopeLocationType: SebiScopeLocationType.cloud,
          location: "Cloud region ap-south (India)",
          hostingType: "saas",
          dataTypes: ["employee_data", "internal_documents"],
          notes: "Demo data. Corporate productivity estate.",
        },
        {
          name: "Demo Offline Backup Vault",
          owner: "Head of IT Operations",
          criticality: Criticality.med,
          scopeLocationType: SebiScopeLocationType.others,
          location: "Offsite vault, Chennai",
          hostingType: "offline",
          dataTypes: ["backups"],
          notes: "Demo data. Immutable offline backup copies (RC.RP.S4).",
        },
      ];
      for (const r of rows) {
        await prisma.systemAsset.create({
          data: {
            orgId: ORG,
            name: r.name,
            owner: r.owner,
            criticality: r.criticality,
            scopeLocationType: r.scopeLocationType,
            location: r.location,
            hostingType: r.hostingType,
            dataTypes: r.dataTypes,
            notes: r.notes,
          },
        });
      }
      return rows.length;
    },
  );

  console.log("Done.");
}

main().finally(() => prisma.$disconnect());
