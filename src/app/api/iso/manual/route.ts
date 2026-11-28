import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { getIsoPackSummary } from "@/lib/iso/pack";
import { BAND_LABEL } from "@/lib/iso/readiness";
import { ismsManualFallback, type IsmsManualInput } from "@/lib/iso/manual";
import { liveContextTitles } from "@/lib/iso/context";
import { activeRoleTitles } from "@/lib/iso/roles";
import { draftIsmsManual } from "@/lib/iso/ai";
import { buildIsmsManualPdf } from "@/lib/iso/manual-pdf";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Assemble the ISMS Manual input from the org's existing ISMS data. */
async function assembleManualInput(orgId: string): Promise<{
  input: IsmsManualInput;
  org: string;
}> {
  const [org, workspace, pack, profile, owners, contextIssueRows, roleRows] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      }),
      getIsoWorkspace(orgId),
      getIsoPackSummary(orgId),
      prisma.isoProfile.findUnique({
        where: { orgId },
        select: { riskMethod: true },
      }),
      prisma.isoSoaEntry.findMany({
        where: { orgId, owner: { not: null } },
        select: { owner: true },
      }),
      prisma.isoContextIssue.findMany({
        where: { orgId, status: { not: "closed" } },
        orderBy: { createdAt: "desc" },
        select: { title: true, status: true },
      }),
      prisma.isoRole.findMany({
        where: { orgId, status: "active" },
        orderBy: { createdAt: "desc" },
        select: { roleTitle: true, status: true },
      }),
    ]);

  // Prefer the dedicated clause-5.3 roles register; fall back to distinct SoA
  // control owners only when no roles have been recorded yet.
  const registerRoles = activeRoleTitles(roleRows);
  const ownerRoles =
    registerRoles.length > 0
      ? [...new Set(registerRoles)]
      : [
          ...new Set(
            owners
              .map((o) => (o.owner ?? "").trim())
              .filter((s): s is string => s.length > 0),
          ),
        ];

  const orgName = org?.name ?? "Organisation";
  const input: IsmsManualInput = {
    orgName,
    scopeStatement: pack?.scopeStatementText ?? "",
    scopeApproved: pack?.scopeStatementApproved ?? false,
    riskMethod: profile?.riskMethod ?? "",
    policyApproved: pack?.policiesApproved ?? 0,
    policyTotal: pack?.policiesTotal ?? 0,
    soaApplicable: workspace.soa.applicable,
    soaImplemented: workspace.soa.implemented,
    soaJustified: workspace.soa.justified,
    clausePct: workspace.clausePct,
    objectivesActive: workspace.objectives.active,
    legalCount: workspace.legal.total,
    partiesActive: workspace.parties.active,
    assetsActive: workspace.assets.active,
    ownerRoles,
    documentedInfo: workspace.documentedInfo.items.map((d) => ({
      label: d.label,
      present: d.present,
    })),
    readinessOverall: workspace.readiness.overall,
    readinessBand:
      BAND_LABEL[workspace.readiness.band] ?? workspace.readiness.band,
    contextIssues: liveContextTitles(contextIssueRows),
  };
  return { input, org: orgName };
}

/** Deterministic ISMS Manual (clause 7.5) as a PDF. Entitlement-gated. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }

  const { input, org } = await assembleManualInput(orgId);
  const manual = ismsManualFallback(input);
  const pdf = await buildIsmsManualPdf({
    org,
    generatedAt: new Date().toISOString(),
    ai: false,
    manual,
  });

  await writeAudit(user.id, "iso.manual.export", orgId, { orgId });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="isms-manual.pdf"`,
    },
  });
}

/** AI-refined ISMS Manual preview (prose only; key-optional). */
export async function POST() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }

  const { input } = await assembleManualInput(orgId);
  const { doc, ai } = await draftIsmsManual(input);

  await writeAudit(user.id, "iso.manual.draft", orgId, { orgId, ai });
  return NextResponse.json({ ok: true, doc, ai });
import { hasPlanFeature } from "@/lib/billing";
}
