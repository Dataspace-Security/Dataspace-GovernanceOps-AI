import { requireOrg } from "@/lib/compliance/tenant";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getSebiReadiness, getSebiCci } from "@/lib/sebi/assessment";
import { SEBI_OBLIGATIONS, dueStatus } from "@/lib/sebi/obligations";
import { toCsv } from "@/lib/compliance/registers";
import { getCategoryMeta, isReCategory } from "@/lib/sebi/profile";
import { writeAudit } from "@/lib/audit";
import { summarizeVapt } from "@/lib/sebi/vapt";
import { summarizeCyberAudits } from "@/lib/sebi/cyber-audit";
import { summarizeCciFilings, cciBand } from "@/lib/sebi/cci-filing";
import { summarizeSubmissions } from "@/lib/sebi/submissions";
import { summarizeSupplyChain } from "@/lib/sebi/supply-chain";
import {
  cciParameterRows,
  CCI_PARAMETER_HEADER,
  compliancePostureRows,
  COMPLIANCE_POSTURE_HEADER,
  boardHeadlineRows,
  boardAttentionRows,
  BOARD_ATTENTION_HEADER,
} from "@/lib/sebi/report";
import { CCI_PARAMETERS } from "@/lib/sebi/cci";
import { buildCciReportPdf, buildBoardReportPdf } from "@/lib/sebi/report-pdf";

function pdfResponse(bytes: Uint8Array, filename: string): NextResponse {
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export const dynamic = "force-dynamic";

type ReportKind = "summary" | "cci" | "compliance" | "board";
const REPORT_FILENAME: Record<ReportKind, string> = {
  summary: "sebi-cscrf-report.csv",
  cci: "sebi-cci-report.csv",
  compliance: "sebi-compliance-status.csv",
  board: "sebi-board-cyber-resilience.csv",
};

/**
 * SEBI CSCRF reports (CSV). `?report=`:
 *   - summary (default): RE category, CCI + band, readiness, per-function rollup.
 *   - cci: the official Annexure-K CCI parameter framework + the org's index.
 *   - compliance: per-function status + operational-register posture (VAPT,
 *     cyber audit, CCI filings, submissions, supply chain).
 *   - board: governance-altitude cyber-resilience summary + attention-required
 *     list for the Board / IT Committee / audit committee.
 */
export async function GET(req: Request) {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const url = new URL(req.url);
  const param = url.searchParams.get("report");
  const kind: ReportKind =
    param === "cci" || param === "compliance" || param === "board"
      ? param
      : "summary";
  // CCI + Board reports also render as a formatted PDF (CSV remains default).
  const asPdf =
    url.searchParams.get("format") === "pdf" &&
    (kind === "cci" || kind === "board");

  const [profile, readiness, cci] = await Promise.all([
    prisma.sebiProfile.findUnique({ where: { orgId } }),
    getSebiReadiness(orgId),
    getSebiCci(orgId),
  ]);

  const categoryLabel =
    profile && isReCategory(profile.reCategory)
      ? getCategoryMeta(profile.reCategory).label
      : "Not profiled";

  // Obligation roll-up.
  const records = await prisma.sebiObligationRecord.findMany({
    where: { orgId },
  });
  const byKey = new Map(records.map((r) => [r.obligationKey, r]));
  const now = new Date();
  const obligationStatuses = SEBI_OBLIGATIONS.map((o) =>
    dueStatus(o.cadence, byKey.get(o.key)?.lastCompletedAt ?? null, now),
  );
  const overdue = obligationStatuses.filter((s) => s === "overdue").length;
  const dueSoon = obligationStatuses.filter((s) => s === "due_soon").length;

  // Operational-register posture (VAPT, cyber audit, CCI filings, submissions,
  // supply chain) — shared by the compliance and board reports.
  async function loadPosture() {
    const [vapts, audits, filings, subs, supply] = await Promise.all([
      prisma.sebiVaptEngagement.findMany({ where: { orgId } }),
      prisma.sebiCyberAudit.findMany({ where: { orgId } }),
      prisma.sebiCciFiling.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sebiSubmission.findMany({ where: { orgId } }),
      prisma.sebiSupplyChainEntry.findMany({ where: { orgId } }),
    ]);
    return {
      vapt: summarizeVapt(
        vapts.map((v) => ({
          status: v.status,
          completedAt: v.completedAt,
          reportSubmittedAt: v.reportSubmittedAt,
          revalidatedAt: v.revalidatedAt,
          open: {
            critical: v.openCritical,
            high: v.openHigh,
            medium: v.openMedium,
            low: v.openLow,
          },
        })),
        now,
      ),
      cyberAudit: summarizeCyberAudits(
        audits.map((a) => ({
          status: a.status,
          completedAt: a.completedAt,
          reportSubmittedAt: a.reportSubmittedAt,
          followOnAuditAt: a.followOnAuditAt,
          open: {
            critical: a.openCritical,
            high: a.openHigh,
            medium: a.openMedium,
            low: a.openLow,
          },
        })),
        now,
      ),
      cci: summarizeCciFilings(
        filings.map((f) => ({ status: f.status, indexValue: f.indexValue })),
      ),
      submissions: summarizeSubmissions(
        subs.map((s) => ({ status: s.status, dueAt: s.dueAt })),
        now,
      ),
      supplyChain: summarizeSupplyChain(
        supply.map((e) => ({
          critical: e.critical,
          sbomObtained: e.sbomObtained,
          concentrationRisk: e.concentrationRisk,
        })),
      ),
    };
  }

  const lines: string[] = [];

  if (kind === "cci") {
    if (asPdf) {
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      });
      await writeAudit(user.id, "sebi.report.export", orgId, {
        orgId,
        kind,
        format: "pdf",
      });
      return pdfResponse(
        await buildCciReportPdf({
          entityName: org?.name ?? "Regulated entity",
          categoryLabel,
          index: cci ? cci.overall.index : null,
          band: cci ? cci.overall.band.label : null,
          scored: cci ? cci.overall.scored : 0,
          byFunction: cci
            ? cci.byFunction.map((f) => ({ label: f.label, index: f.index }))
            : [],
          params: CCI_PARAMETERS.map((p) => ({
            sNo: p.sNo,
            measureId: p.measureId,
            target: p.target,
            weightage: p.weightage,
          })),
          generatedAt: now.toISOString().slice(0, 10),
        }),
        "sebi-cci-report.pdf",
      );
    }
    // SEBI-format CCI report (Annexure-K): the org's index + the official
    // 23-parameter measurement framework it is reported against.
    lines.push(
      toCsv(
        ["metric", "value"],
        [
          ["Report", "Cyber Capability Index (Annexure-K)"],
          ["RE category", categoryLabel],
          ["Cyber Capability Index", cci ? String(cci.overall.index) : "—"],
          ["CCI maturity band", cci ? cci.overall.band.label : "—"],
          ["Parameters scored", cci ? `${cci.overall.scored}/23` : "0/23"],
          ["Generated at", now.toISOString()],
        ],
      ),
    );
    lines.push("");
    lines.push(toCsv(CCI_PARAMETER_HEADER, cciParameterRows()));
  } else if (kind === "board") {
    // Board / audit-committee cyber-resilience report.
    const [org, posture, openIncidents] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      }),
      loadPosture(),
      prisma.incident.count({
        where: { orgId, status: { not: "closed" } },
      }),
    ]);

    const headline = boardHeadlineRows({
      entityName: org?.name ?? "Regulated entity",
      categoryLabel,
      generatedAt: now.toISOString(),
      cciIndex: cci ? cci.overall.index : null,
      cciBand: cci ? cci.overall.band.label : null,
      readiness: readiness ? readiness.readinessScore : null,
    });
    const attention = boardAttentionRows({
      obligationsOverdue: overdue,
      vaptOpenCritical: posture.vapt.openCritical,
      cyberAuditsOpen: posture.cyberAudit.open,
      submissionsOverdue: posture.submissions.overdue,
      concentrationRisk: posture.supplyChain.concentrationRisk,
      openIncidents,
    });

    if (asPdf) {
      await writeAudit(user.id, "sebi.report.export", orgId, {
        orgId,
        kind,
        format: "pdf",
      });
      return pdfResponse(
        await buildBoardReportPdf({
          entityName: org?.name ?? "Regulated entity",
          categoryLabel,
          generatedAt: now.toISOString().slice(0, 10),
          cciIndex: cci ? cci.overall.index : null,
          cciBand: cci ? cci.overall.band.label : null,
          readiness: readiness ? readiness.readinessScore : null,
          byFunction: readiness
            ? readiness.byFunction.map((f) => ({
                label: f.label,
                readiness: f.score,
              }))
            : [],
          attention: attention.map(([item, count, status]) => ({
            item,
            count: Number(count),
            actionRequired: status === "Action required",
          })),
        }),
        "sebi-board-cyber-resilience.pdf",
      );
    }

    lines.push(toCsv(["metric", "value"], headline));
    lines.push("");
    lines.push(toCsv(BOARD_ATTENTION_HEADER, attention));
    lines.push("");
    lines.push(
      toCsv(
        ["sign-off", "name", "date"],
        [
          ["Reviewed by IT Committee for REs", "", ""],
          ["Placed before Board / Partners / Proprietor", "", ""],
        ],
      ),
    );
  } else {
    // summary / compliance both lead with the headline metrics + per-function.
    lines.push(
      toCsv(
        ["metric", "value"],
        [
          ["RE category", categoryLabel],
          ["Category source", profile?.categorySource ?? "—"],
          ["Cyber Capability Index", cci ? String(cci.overall.index) : "—"],
          ["CCI maturity band", cci ? cci.overall.band.label : "—"],
          [
            "Overall readiness (%)",
            readiness ? String(readiness.readinessScore) : "—",
          ],
          [
            "Standards answered",
            readiness ? `${readiness.answered}/${readiness.total}` : "—",
          ],
          ["Obligations overdue", String(overdue)],
          ["Obligations due soon", String(dueSoon)],
          ["Generated at", now.toISOString()],
        ],
      ),
    );

    if (readiness) {
      lines.push("");
      lines.push(
        toCsv(
          [
            "function",
            "readiness",
            "cci",
            "implemented",
            "partial",
            "open",
            "na",
          ],
          readiness.byFunction.map((f) => {
            const fnCci = cci?.byFunction.find((c) => c.fn === f.fn);
            return [
              f.label,
              f.score,
              fnCci ? fnCci.index : "",
              f.implemented,
              f.partial,
              f.notImplemented,
              f.na,
            ];
          }),
        ),
      );
    }

    if (kind === "compliance") {
      const posture = await loadPosture();
      lines.push("");
      lines.push(
        toCsv(
          COMPLIANCE_POSTURE_HEADER,
          compliancePostureRows({
            vapt: {
              total: posture.vapt.total,
              open: posture.vapt.open,
              overdue: posture.vapt.overdue,
              openCritical: posture.vapt.openCritical,
            },
            cyberAudit: {
              total: posture.cyberAudit.total,
              open: posture.cyberAudit.open,
              overdue: posture.cyberAudit.overdue,
            },
            cci: {
              latestIndex: posture.cci.latestIndex,
              band:
                posture.cci.latestIndex !== null
                  ? cciBand(posture.cci.latestIndex).label
                  : null,
            },
            submissions: {
              pending: posture.submissions.pending,
              overdue: posture.submissions.overdue,
            },
            supplyChain: {
              sbomCoveragePct: posture.supplyChain.sbomCoveragePct,
              concentrationRisk: posture.supplyChain.concentrationRisk,
            },
          }),
        ),
      );
    }
  }

  await writeAudit(user.id, "sebi.report.export", orgId, { orgId, kind });

  const body = lines.join("\n");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${REPORT_FILENAME[kind]}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
