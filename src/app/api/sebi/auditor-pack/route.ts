import { NextResponse } from "next/server";
import JSZip from "jszip";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { readEvidenceFile } from "@/lib/compliance/storage";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getSebiReadiness } from "@/lib/sebi/assessment";
import { getCategoryMeta, isReCategory } from "@/lib/sebi/profile";
import { toCsv } from "@/lib/compliance/registers";
import { writeAudit } from "@/lib/audit";
import { getObligationDef } from "@/lib/sebi/obligations";
import {
  CYBER_AUDIT_SCOPE_NOTE,
  auditCoverageVerdict,
} from "@/lib/sebi/auditor-pack";
import { VAPT_STATUS_LABEL } from "@/lib/sebi/vapt";
import { CYBER_AUDIT_STATUS_LABEL } from "@/lib/sebi/cyber-audit";
import {
  CCI_FILING_STATUS_LABEL,
  CCI_FILING_METHOD_LABEL,
} from "@/lib/sebi/cci-filing";
import {
  SUBMISSION_KIND_LABEL,
  SUBMISSION_STATUS_LABEL,
  REPORTING_AUTHORITY_LABEL,
} from "@/lib/sebi/submissions";
import {
  EXCEPTION_SOURCE_LABEL,
  EXCEPTION_CATEGORY_LABEL,
  type ExceptionSource,
  type ExceptionCategory,
} from "@/lib/sebi/exceptions";
import { SEBI_POLICY_CATALOG } from "@/content/sebi-policy-catalog";
import { buildPolicyPdf } from "@/lib/ai/policy-pdf";

const POLICY_FN_LABEL: Record<string, string> = {
  GV: "Governance",
  ID: "Identify",
  PR: "Protect",
  DE: "Detect",
  RS: "Respond",
  RC: "Recover",
  EV: "Evolve",
};
const POLICY_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  needs_update: "Needs update",
};
// Same sanitisation used for the ZIP entry name, so the manifest pointer and the
// actual file path always match (filenames with spaces/specials included).
const safePolicyFile = (s: string) =>
  s.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);

export const dynamic = "force-dynamic";

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "—");

/**
 * Auditor evidence pack (CSV manifest) scoped to the cyber-audit TOR: per-CSCRF-
 * function coverage verdicts + an index of every operational artifact (obligation
 * evidence, VAPT, cyber audits, CCI filings, submissions, supply-chain) the
 * CERT-In auditor can request. Tenant-scoped + entitlement-gated + audited.
 */
export async function GET() {
  const { user, orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const [
    profile,
    readiness,
    records,
    vapts,
    audits,
    filings,
    subs,
    supply,
    exceptions,
    org,
    policyDocs,
  ] = await Promise.all([
    prisma.sebiProfile.findUnique({ where: { orgId } }),
    getSebiReadiness(orgId),
    prisma.sebiObligationRecord.findMany({
      where: { orgId },
      include: {
        evidence: {
          select: { kind: true, fileName: true, url: true, uploadedAt: true },
        },
      },
    }),
    prisma.sebiVaptEngagement.findMany({ where: { orgId } }),
    prisma.sebiCyberAudit.findMany({ where: { orgId } }),
    prisma.sebiCciFiling.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.sebiSubmission.findMany({ where: { orgId } }),
    prisma.sebiSupplyChainEntry.findMany({ where: { orgId } }),
    prisma.sebiException.findMany({
      where: { orgId },
      orderBy: [{ closed: "asc" }, { createdAt: "desc" }],
    }),
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.sebiPolicyDocument.findMany({ where: { orgId } }),
  ]);

  const now = new Date();
  const categoryLabel =
    profile && isReCategory(profile.reCategory)
      ? getCategoryMeta(profile.reCategory).label
      : "Not profiled";

  const lines: string[] = [];

  // Header.
  lines.push(
    toCsv(
      ["field", "value"],
      [
        ["Report", "SEBI CSCRF auditor evidence pack"],
        ["RE category", categoryLabel],
        ["Audit scope", CYBER_AUDIT_SCOPE_NOTE],
        ["Generated at", now.toISOString()],
      ],
    ),
  );

  // TOR coverage by CSCRF function.
  lines.push("");
  lines.push("# Cyber-audit TOR coverage by CSCRF function");
  lines.push(
    toCsv(
      ["function", "standards", "implemented", "partial", "open", "verdict"],
      (readiness?.byFunction ?? []).map((f) => [
        f.label,
        f.total,
        f.implemented,
        f.partial,
        f.notImplemented,
        auditCoverageVerdict(f.implemented, f.partial, f.total, f.na),
      ]),
    ),
  );

  // Evidence index — obligation evidence.
  lines.push("");
  lines.push("# Evidence index — Obligation evidence");
  const obligationRows: string[][] = [];
  for (const rec of records) {
    const def = getObligationDef(rec.obligationKey);
    for (const e of rec.evidence) {
      obligationRows.push([
        def?.title ?? rec.obligationKey,
        e.kind,
        e.fileName ?? e.url ?? "—",
        fmt(e.uploadedAt),
      ]);
    }
  }
  lines.push(
    toCsv(["obligation", "kind", "evidence", "uploaded"], obligationRows),
  );

  // VAPT engagements.
  lines.push("");
  lines.push("# Evidence index — VAPT engagements");
  lines.push(
    toCsv(
      [
        "title",
        "auditor",
        "period",
        "status",
        "report submitted",
        "open",
        "report file",
      ],
      vapts.map((v) => [
        v.title,
        v.auditorName ?? "—",
        v.periodOfAudit ?? "—",
        VAPT_STATUS_LABEL[v.status],
        fmt(v.reportSubmittedAt),
        v.openCritical + v.openHigh + v.openMedium + v.openLow,
        v.reportFileKey ? `reports/vapt/${v.reportFileName}` : "—",
      ]),
    ),
  );

  // Cyber audits.
  lines.push("");
  lines.push("# Evidence index — Cyber audits");
  lines.push(
    toCsv(
      ["title", "auditor", "period", "status", "report", "MD/CEO declared"],
      audits.map((a) => [
        a.title,
        a.auditorName ?? "—",
        a.periodOfAudit ?? "—",
        CYBER_AUDIT_STATUS_LABEL[a.status],
        fmt(a.reportSubmittedAt),
        fmt(a.mdCeoDeclaredAt),
      ]),
    ),
  );

  // CCI filings.
  lines.push("");
  lines.push("# Evidence index — CCI filings");
  lines.push(
    toCsv(
      ["period", "method", "index", "status", "submitted"],
      filings.map((f) => [
        f.periodLabel,
        CCI_FILING_METHOD_LABEL[f.method],
        f.indexValue !== null ? String(f.indexValue) : "—",
        CCI_FILING_STATUS_LABEL[f.status],
        fmt(f.submittedAt),
      ]),
    ),
  );

  // Statutory submissions.
  lines.push("");
  lines.push("# Evidence index — Statutory submissions");
  lines.push(
    toCsv(
      ["filing", "period", "authority", "status", "acknowledgement"],
      subs.map((s) => [
        SUBMISSION_KIND_LABEL[s.kind],
        s.periodLabel,
        REPORTING_AUTHORITY_LABEL[s.reportingAuthority],
        SUBMISSION_STATUS_LABEL[s.status],
        s.acknowledgementRef ?? "—",
      ]),
    ),
  );

  // Supply-chain / SBOM.
  lines.push("");
  lines.push("# Evidence index — Supply-chain / SBOM");
  lines.push(
    toCsv(
      ["name", "critical", "SBOM obtained", "SBOM reference"],
      supply.map((e) => [
        e.name,
        e.critical ? "yes" : "no",
        e.sbomObtained ? "yes" : "no",
        e.sbomRef ?? "—",
      ]),
    ),
  );

  // Exceptions / open observations (§4.4 Box Item 2, Table 20).
  lines.push("");
  lines.push("# Evidence index — Exceptions / open observations");
  lines.push(
    toCsv(
      ["title", "source", "category", "risk", "board approved", "status"],
      exceptions.map((e) => [
        e.title,
        EXCEPTION_SOURCE_LABEL[e.source as ExceptionSource],
        EXCEPTION_CATEGORY_LABEL[e.category as ExceptionCategory],
        e.riskRating,
        e.boardApproved ? "yes" : "no",
        e.closed ? "closed" : "open",
      ]),
    ),
  );

  // Policy register (S44) — the CSCRF policy library and its status.
  lines.push("");
  lines.push("# Policy register");
  const policyByKey = new Map(policyDocs.map((p) => [p.policyKey, p]));
  lines.push(
    toCsv(
      [
        "policy",
        "function",
        "mandate",
        "status",
        "source",
        "owner",
        "review due",
        "document",
      ],
      SEBI_POLICY_CATALOG.map((entry) => {
        const d = policyByKey.get(entry.key);
        return [
          entry.title,
          POLICY_FN_LABEL[entry.fn] ?? entry.fn,
          entry.mandatedBy.join(" "),
          d ? (POLICY_STATUS_LABEL[d.status] ?? d.status) : "Not started",
          d?.source ?? "—",
          d?.ownerName ?? "—",
          d?.reviewDueAt ? fmt(d.reviewDueAt) : "—",
          d
            ? `policies/${entry.key}${d.source === "uploaded" ? "-" + safePolicyFile(d.fileName ?? "file") : ".pdf"}`
            : "—",
        ];
      }),
    ),
  );

  // Bundle the manifest with the actual uploaded VAPT report documents
  // (Annexure-A) so the CERT-In auditor receives both the index and the files.
  const zip = new JSZip();
  zip.file("auditor-evidence-pack.csv", lines.join("\n"));

  const reportsDir = zip.folder("reports/vapt");
  let vaptReportsAttached = 0;
  for (const [i, v] of vapts.entries()) {
    if (!v.reportFileKey || !v.reportFileName) continue;
    try {
      const bytes = await readEvidenceFile(v.reportFileKey);
      const safe = (s: string) =>
        s.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
      // Index-prefixed to guarantee uniqueness across same-named engagements.
      reportsDir?.file(
        `${i + 1}-${safe(v.title)}-${safe(v.reportFileName)}`,
        bytes,
      );
      vaptReportsAttached++;
    } catch {
      // File missing on disk — it's still indexed in the manifest; skip the binary.
    }
  }

  // Attach the actual policy documents (S44): generated → rendered branded PDF,
  // uploaded → the original file. Indexed in the "Policy register" manifest above.
  const policiesDir = zip.folder("policies");
  let policiesAttached = 0;
  for (const d of policyDocs) {
    try {
      if (d.source === "generated" && d.content) {
        const pdf = await buildPolicyPdf({
          title: d.title,
          framework: "sebi_cscrf",
          company: org?.name ?? "Organisation",
          dateStr: fmt(d.updatedAt),
          contentMarkdown: d.content,
        });
        policiesDir?.file(`${d.policyKey}.pdf`, pdf);
        policiesAttached++;
      } else if (d.source === "uploaded" && d.fileUrl) {
        const bytes = await readEvidenceFile(d.fileUrl);
        policiesDir?.file(
          `${d.policyKey}-${safePolicyFile(d.fileName ?? "file")}`,
          bytes,
        );
        policiesAttached++;
      }
    } catch {
      // Indexed in the manifest; skip the binary if rendering/reading fails.
    }
  }

  const out = await zip.generateAsync({ type: "uint8array" });

  await writeAudit(user.id, "sebi.auditor_pack.export", orgId, {
    orgId,
    vaptReportsAttached,
    policiesAttached,
  });

  return new NextResponse(Buffer.from(out), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="sebi-auditor-evidence-pack.zip"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
