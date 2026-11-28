import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  internalAuditReportFallback,
  type IaReportInput,
} from "@/lib/iso/ia-report";
import { draftInternalAuditReport } from "@/lib/iso/ai";
import { buildIaReportPdf } from "@/lib/iso/ia-report-pdf";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const FINDING_ORDER: Record<string, number> = {
  major: 0,
  minor: 1,
  observation: 2,
  opportunity: 3,
};
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Assemble the IA report input for an audit the caller's org owns. Null if not. */
async function assembleIaInput(
  orgId: string,
  auditId: string,
): Promise<{ input: IaReportInput; auditId: string } | null> {
  const [org, audit] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.isoAudit.findUnique({
      where: { id: auditId },
      include: { program: true, findings: true },
    }),
  ]);
  if (!audit || audit.orgId !== orgId) return null;

  const findings = audit.findings
    .slice()
    .sort(
      (a, b) =>
        (FINDING_ORDER[a.type] ?? 9) - (FINDING_ORDER[b.type] ?? 9) ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    )
    .map((f) => ({
      type: f.type,
      controlCode: f.controlCode,
      description: f.description,
      correction: f.correction,
      rootCause: f.rootCause,
      action: f.action,
      ownerRole: f.ownerRole,
      dueDate: iso(f.dueDate),
      status: f.status,
    }));

  const input: IaReportInput = {
    orgName: org?.name ?? "Organisation",
    auditTitle: audit.title,
    scope: audit.scope,
    criteria: audit.criteria,
    auditorName: audit.auditorName,
    conductedDate: iso(audit.scheduledDate),
    auditStatus: audit.status,
    programmeYear: audit.program?.year ?? null,
    programmeObjective: audit.program?.objective ?? null,
    findings,
  };
  return { input, auditId: audit.id };
}

/** Deterministic internal audit report (clause 9.2) as a PDF. Entitlement-gated. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }
  const { id } = await params;
  const assembled = await assembleIaInput(orgId, id);
  if (!assembled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const report = internalAuditReportFallback(assembled.input);
  const pdf = await buildIaReportPdf({
    org: assembled.input.orgName,
    generatedAt: new Date().toISOString(),
    auditorName: assembled.input.auditorName,
    conductedDate: assembled.input.conductedDate,
    auditStatus: assembled.input.auditStatus,
    programmeYear: assembled.input.programmeYear,
    report,
  });

  await writeAudit(user.id, "iso.audit.report.export", id, { orgId });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="internal-audit-report.pdf"`,
    },
  });
}

/** AI-refined internal audit report preview (prose only; key-optional). */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }
  const { id } = await params;
  const assembled = await assembleIaInput(orgId, id);
  if (!assembled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const { report, ai } = await draftInternalAuditReport(assembled.input);

  await writeAudit(user.id, "iso.audit.report.draft", id, { orgId, ai });
  return NextResponse.json({ ok: true, report, ai });
import { hasPlanFeature } from "@/lib/billing";
}
