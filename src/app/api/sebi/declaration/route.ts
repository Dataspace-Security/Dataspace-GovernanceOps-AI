import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { getCategoryMeta, isReCategory } from "@/lib/sebi/profile";
import { buildDeclarationPdf } from "@/lib/sebi/report-pdf";

export const dynamic = "force-dynamic";

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/**
 * MD/CEO declaration document (PDF) for a VAPT (Annexure-A) or cyber-audit
 * (Annexure-B) engagement, pre-filled from the engagement + RE profile.
 * `?type=vapt|cyber_audit&id=<engagementId>`.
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
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");
  if ((type !== "vapt" && type !== "cyber_audit") || !id) {
    return NextResponse.json(
      { error: "type (vapt|cyber_audit) and id are required" },
      { status: 422 },
    );
  }

  const [org, profile] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.sebiProfile.findUnique({ where: { orgId } }),
  ]);
  const categoryLabel =
    profile && isReCategory(profile.reCategory)
      ? getCategoryMeta(profile.reCategory).label
      : "Not profiled";

  let auditorName: string | null;
  let periodOfAudit: string | null;
  let reportSubmittedAt: Date | null;
  let itCommitteeApprovedAt: Date | null;

  if (type === "vapt") {
    const e = await prisma.sebiVaptEngagement.findFirst({
      where: { id, orgId },
      select: {
        auditorName: true,
        periodOfAudit: true,
        reportSubmittedAt: true,
        itCommitteeApprovedAt: true,
      },
    });
    if (!e) return NextResponse.json({ error: "Not found" }, { status: 404 });
    ({ auditorName, periodOfAudit, reportSubmittedAt, itCommitteeApprovedAt } =
      e);
  } else {
    const e = await prisma.sebiCyberAudit.findFirst({
      where: { id, orgId },
      select: {
        auditorName: true,
        periodOfAudit: true,
        reportSubmittedAt: true,
        itCommitteeApprovedAt: true,
      },
    });
    if (!e) return NextResponse.json({ error: "Not found" }, { status: 404 });
    ({ auditorName, periodOfAudit, reportSubmittedAt, itCommitteeApprovedAt } =
      e);
  }

  const bytes = await buildDeclarationPdf({
    kind: type,
    entityName: org?.name ?? "Regulated entity",
    categoryLabel,
    auditorName,
    periodOfAudit,
    reportSubmittedAt: day(reportSubmittedAt),
    itCommitteeApprovedAt: day(itCommitteeApprovedAt),
    generatedAt: new Date().toISOString().slice(0, 10),
  });

  await writeAudit(user.id, "sebi.declaration.export", id, { orgId, type });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="sebi-${type}-md-ceo-declaration.pdf"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
