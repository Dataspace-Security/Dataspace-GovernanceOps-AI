import { notFound } from "next/navigation";
import { requireClientAccess } from "@/lib/consultant";
import { prisma } from "@/lib/prisma";
import { buildReportModel } from "@/lib/compliance/report";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  SEBI_RE_TYPES,
  getCategoryMeta,
  isReCategory,
} from "@/lib/sebi/profile";
import { Section } from "@/components/ui";
import { ClientDelivery } from "./ClientDelivery";

const FW_LABEL: Record<string, string> = {
  dpdp: "DPDP",
  sebi_cscrf: "SEBI CSCRF",
};

export const dynamic = "force-dynamic";

export default async function ClientPage({
  params,
}: {
  params: Promise<{ clientOrgId: string }>;
}) {
  const me = await requireClientAccess((await params).clientOrgId);
  const { clientOrgId } = await params;

  const org = await prisma.organization.findUnique({
    where: { id: clientOrgId },
    select: { name: true },
  });
  if (!org) notFound();

  // Framework licensing for this client (self-service assign/revoke). The
  // licensing consultant is the engagement holder (the current user, or — for
  // a Super Admin viewing — whoever holds the active engagement).
  const consultantUserId =
    me.role === "SUPER_ADMIN"
      ? ((
          await prisma.clientEngagement.findFirst({
            where: { clientOrgId, status: "active" },
            select: { consultantUserId: true },
          })
        )?.consultantUserId ?? me.id)
      : me.id;
  const [licenses, clientEnts] = await Promise.all([
    prisma.consultantLicense.findMany({ where: { consultantUserId } }),
    prisma.frameworkEntitlement.findMany({
      where: { orgId: clientOrgId, source: "consultant", status: "active" },
      select: { frameworkKey: true },
    }),
  ]);
  const assignedKeys = new Set(clientEnts.map((e) => e.frameworkKey));
  const frameworks = licenses.map((l) => ({
    key: l.frameworkKey,
    seatsLeft: Math.max(0, l.seatsTotal - l.seatsUsed),
    assigned: assignedKeys.has(l.frameworkKey),
  }));

  const assessments = await prisma.assessment.findMany({
    where: { orgId: clientOrgId },
    orderBy: { createdAt: "desc" },
  });

  // Per-framework state for the picker tiles (S43): the latest assessment for
  // each framework key, if any. Membership is by array `.includes` (mirrors the
  // DB `has` filter) — never frameworkIds[0], which would misclassify a
  // multi-framework assessment.
  const FRAMEWORK_KEYS = ["dpdp", "sebi_cscrf"] as const;
  const frameworkState = Object.fromEntries(
    FRAMEWORK_KEYS.map((key) => {
      const a = assessments.find((x) => x.frameworkIds.includes(key));
      return [
        key,
        a
          ? {
              exists: true,
              assessmentId: a.id,
              readinessScore: a.readinessScore,
            }
          : { exists: false, assessmentId: null, readinessScore: null },
      ];
    }),
  ) as Record<
    (typeof FRAMEWORK_KEYS)[number],
    {
      exists: boolean;
      assessmentId: string | null;
      readinessScore: number | null;
    }
  >;

  // SEBI readiness for the consultant flow: entitlement + RE profile.
  const [sebiEntitled, sebiProfile] = await Promise.all([
    hasFrameworkEntitlement(clientOrgId, "sebi_cscrf"),
    prisma.sebiProfile.findUnique({
      where: { orgId: clientOrgId },
      select: { reType: true, reCategory: true },
    }),
  ]);
  const sebi = {
    entitled: sebiEntitled,
    reTypes: SEBI_RE_TYPES,
    profile: sebiProfile
      ? {
          reType: sebiProfile.reType,
          reCategory: sebiProfile.reCategory,
          categoryLabel: isReCategory(sebiProfile.reCategory)
            ? getCategoryMeta(sebiProfile.reCategory).label
            : sebiProfile.reCategory,
        }
      : null,
  };

  const latest = assessments[0];
  const model = latest ? await buildReportModel(latest.id, clientOrgId) : null;

  return (
    <Section>
      <ClientDelivery
        clientOrgId={clientOrgId}
        clientName={org.name}
        consultantUserId={consultantUserId}
        frameworks={frameworks}
        sebi={sebi}
        frameworkState={frameworkState}
        assessments={assessments.map((a) => ({
          id: a.id,
          framework: FW_LABEL[a.frameworkIds[0]] ?? a.frameworkIds[0],
          readiness: a.readinessScore,
          createdAt: a.createdAt.toISOString().slice(0, 10),
        }))}
        summary={
          model
            ? {
                readiness: model.readiness,
                maturity: model.maturityLabel,
                openGaps: model.counts.openGaps,
                blocked: model.counts.blocked,
                effort: model.effort,
                estimatedDays: model.estimatedDays,
                budgetBand: model.budgetBand,
                topRisks: model.topRisks.map((r) => ({
                  control: r.control,
                  rating: r.rating,
                })),
                remediationOpen: model.remediation.filter(
                  (r) => r.status !== "closed",
                ).length,
                remediationTotal: model.remediation.length,
              }
            : null
        }
      />
    </Section>
  );
}
