import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { buildReportModel } from "@/lib/compliance/report";
import { buildXlsx, type Sheet } from "@/lib/xlsx";
import { writeAudit } from "@/lib/audit";

/** Multi-sheet Excel report: summary, checklist, risk/gaps, remediation, RoPA. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;
  const m = await buildReportModel(id, orgId);
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const summary: Sheet = {
    name: "Summary",
    rows: [
      ["Dataspace GovernanceOps AI — Compliance Report"],
      [],
      ["Organisation", m.company],
      ["Classification", m.roleLabel],
      ["Generated", m.generatedAt.toISOString().slice(0, 10)],
      ["Readiness", `${m.readiness}%`],
      ["Maturity", m.maturityLabel],
      ["Estimated effort", m.effort ?? "—"],
      ["Estimated timeline", m.estimatedDays ? `${m.estimatedDays} days` : "—"],
      ["Estimated budget", m.budgetBand ?? "—"],
      [],
      ["Controls", m.counts.controls],
      ["Questions", m.counts.questions],
      ["Implemented", m.counts.implemented],
      ["Partial", m.counts.partial],
      ["Not implemented", m.counts.notImplemented],
      ["N/A", m.counts.na],
      ["Open gaps", m.counts.openGaps],
      ["Blocked", m.counts.blocked],
      ["Evidence items", m.counts.evidence],
      [],
      ["Framework", "Score", "Maturity"],
      ...m.frameworks.map((f) => [f.name, `${f.score}%`, f.maturity]),
      [],
      ["Awareness & readiness tooling, not legal advice."],
    ],
  };

  const checklist: Sheet = {
    name: "Checklist",
    rows: [
      [
        "Code",
        "Control",
        "Category",
        "DPDP Ref",
        "Question",
        "Status",
        "Evidence",
        "Verified",
      ],
      ...m.controls.flatMap((c) =>
        c.items.map((it) => [
          c.code,
          c.title,
          c.category,
          c.reference ?? "",
          it.text,
          it.statusLabel + (it.blocked ? " (blocked)" : ""),
          it.evidenceCount,
          it.evidenceVerified,
        ]),
      ),
    ],
  };

  const risk: Sheet = {
    name: "Risk & Gaps",
    rows: [
      ["Code", "Control", "Category", "Priority", "Blocked", "DPDP Ref"],
      ...m.gaps.map((g) => [
        g.code,
        g.control,
        g.category,
        g.priority,
        g.blocked ? "Yes" : "No",
        g.reference ?? "",
      ]),
    ],
  };

  const remediation: Sheet = {
    name: "Remediation",
    rows: [
      ["Activity", "Priority", "Status", "Due"],
      ...m.remediation.map((r) => [
        r.title,
        r.priority,
        r.status,
        r.due ? r.due.toISOString().slice(0, 10) : "",
      ]),
    ],
  };

  const ropa: Sheet = {
    name: "RoPA",
    rows: [
      [
        "Department",
        "Data categories",
        "Purpose",
        "Legal basis",
        "Retention",
        "Recipients",
        "Owner",
      ],
      ...m.ropa.map((r) => [
        r.department,
        r.dataCategories,
        r.purpose,
        r.legalBasis ?? "",
        r.retention ?? "",
        r.recipients,
        r.owner ?? "",
      ]),
    ],
  };

  // Recommendations (AI or rule-derived), control-level.
  const recommended = m.controls.filter((c) => c.recommendation);
  const recommendations: Sheet = {
    name: "Recommendations",
    rows: [
      ["Code", "Control", "Priority", "Owner", "Recommendation"],
      ...recommended.map((c) => [
        c.code,
        c.title,
        c.priority ?? "",
        c.ownerRole ?? "",
        c.recommendation ?? "",
      ]),
    ],
  };

  const sheets = [summary, checklist, risk, remediation, recommendations, ropa];
  if (m.roadmap && m.roadmap.length) {
    sheets.push({
      name: "Roadmap",
      rows: [
        ["Phase", "Title", "Focus", "Controls"],
        ...m.roadmap.map((p) => [
          p.phase,
          p.title,
          p.focus,
          p.controlCodes.join(", "),
        ]),
      ],
    });
  }

  const buf = buildXlsx(sheets);
  await writeAudit(user.id, "compliance.report.xlsx", id, { orgId });

  const fileName = `compliance-${m.company.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "private, no-store",
    },
  });
}
