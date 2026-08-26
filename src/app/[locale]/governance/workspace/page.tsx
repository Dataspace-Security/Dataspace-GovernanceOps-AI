import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Boxes } from "lucide-react";
import { GovernanceHub } from "../GovernanceHub";

export const dynamic = "force-dynamic";

/**
 * Governance Workspace — vendor risk register, system inventory, evidence
 * library and per-assessment governance (RoPA / data flow / maturity / heat
 * map). Its own page so the governance hub links into it as one menu entry.
 */
export default async function GovernanceWorkspacePage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Governance Workspace"
        description="Vendor risk register, system inventory, evidence library and per-assessment RoPA, data-flow mapping, domain maturity and risk heat map."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [vendors, systems, assessments, evidence] = await Promise.all([
    prisma.vendor.findMany({
      where: { orgId: user.orgId },
      orderBy: { name: "asc" },
    }),
    prisma.systemAsset.findMany({
      where: { orgId: user.orgId },
      orderBy: { name: "asc" },
    }),
    prisma.assessment.findMany({
      where: { orgId: user.orgId },
      orderBy: { createdAt: "desc" },
      include: { companyProfile: { select: { name: true } } },
    }),
    prisma.evidence.findMany({
      where: { item: { assessment: { orgId: user.orgId } } },
      orderBy: { uploadedAt: "desc" },
      take: 100,
      include: {
        item: {
          select: { control: { select: { title: true } } },
        },
      },
    }),
  ]);

  return (
    <Section>
      <Link
        href="/governance"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> Governance
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow="Governance"
        icon={<Boxes className="h-3.5 w-3.5" />}
        title="Workspace"
        subtitle="Vendor risk register, system inventory, and per-assessment RoPA, data-flow mapping, domain maturity and risk heat map."
      />

      <GovernanceHub
        initialVendors={vendors.map((v) => ({
          id: v.id,
          name: v.name,
          type: v.type,
          processesPII: v.processesPII,
          dpaSigned: v.dpaSigned,
          securityAssessed: v.securityAssessed,
          dataLocation: v.dataLocation,
          riskRating: v.riskRating,
        }))}
        initialSystems={systems.map((s) => ({
          id: s.id,
          name: s.name,
          owner: s.owner,
          dataTypes: s.dataTypes,
          criticality: s.criticality,
          hostingType: s.hostingType,
        }))}
        assessments={assessments.map((a) => ({
          id: a.id,
          name: a.companyProfile.name,
          readiness: a.readinessScore,
        }))}
        evidence={evidence.map((e) => ({
          id: e.id,
          label: e.fileName ?? e.url ?? "evidence",
          kind: e.kind,
          status: e.status,
          control: e.item.control.title,
        }))}
      />
    </Section>
  );
}
