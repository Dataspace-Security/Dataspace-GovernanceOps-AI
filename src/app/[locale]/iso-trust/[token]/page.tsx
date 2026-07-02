import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { isoTrustBadge, ISO_CERT_STAGE_LABEL } from "@/lib/iso/trust";
import { Card, Section } from "@/components/ui";
import { GaugeRing } from "@/components/ui-kit";
import { ShieldCheck, Award, FileCheck2, ListChecks } from "lucide-react";

export const dynamic = "force-dynamic";

const isoDay = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : null;

/**
 * Public, unauthenticated ISO 27001 Trust Center. Shows only the certification
 * status, readiness and high-level control/policy counts — no evidence, risks
 * or documents. Readable by anyone with a valid, enabled token.
 */
export default async function PublicIsoTrustPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.isoTrustShare.findUnique({ where: { token } });
  if (!share || !share.enabled) notFound();

  const [org, workspace, cert, approvedPolicies] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: share.orgId },
      select: { name: true },
    }),
    getIsoWorkspace(share.orgId),
    prisma.isoCertification.findUnique({
      where: { orgId: share.orgId },
      select: {
        stage: true,
        certBody: true,
        certNumber: true,
        certifiedAt: true,
        expiresAt: true,
      },
    }),
    prisma.isoPolicyDocument.count({
      where: { orgId: share.orgId, status: "approved" },
    }),
  ]);

  const badge = isoTrustBadge({
    stage: cert?.stage,
    overallPct: workspace.readiness.overall,
  });
  const certified = badge.key === "certified";
  const soa = workspace.soa;

  const TONE: Record<string, string> = {
    ok: "bg-success/12 text-success",
    progress: "bg-primary/12 text-primary",
    early: "bg-surface-muted text-text-tertiary",
  };

  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {org?.name ?? "Organisation"} · ISO 27001 Trust Center
            </h1>
            <p className="text-muted-foreground text-sm">
              Information security posture, shared publicly.
            </p>
          </div>
        </div>

        <Card className="mt-6 flex flex-wrap items-center gap-6">
          <GaugeRing pct={workspace.readiness.overall} size={108}>
            <div className="text-center">
              <span className="block text-2xl font-semibold tabular-nums">
                {workspace.readiness.overall}
              </span>
              <span className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                Readiness
              </span>
            </div>
          </GaugeRing>
          <div className="min-w-0 flex-1 space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${TONE[badge.tone]}`}
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              {badge.label}
            </span>
            <p className="text-muted-foreground text-sm">
              Programme stage:{" "}
              <span className="text-foreground font-medium">
                {ISO_CERT_STAGE_LABEL[cert?.stage ?? "preparation"] ??
                  "Preparation"}
              </span>
            </p>
          </div>
        </Card>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Card>
            <ListChecks className="text-primary h-5 w-5" aria-hidden="true" />
            <h2 className="mt-2 font-bold">Annex A controls</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {soa.implemented} of {soa.applicable} applicable controls
              implemented ({soa.implementedPct}%).
            </p>
          </Card>
          <Card>
            <FileCheck2 className="text-primary h-5 w-5" aria-hidden="true" />
            <h2 className="mt-2 font-bold">Policies</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {approvedPolicies} approved ISMS{" "}
              {approvedPolicies === 1 ? "policy" : "policies"}.
            </p>
          </Card>
        </div>

        {certified && (
          <Card className="mt-3">
            <Award className="text-success h-5 w-5" aria-hidden="true" />
            <h2 className="mt-2 font-bold">Certification</h2>
            <dl className="text-muted-foreground mt-1 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {cert?.certBody && (
                <div className="flex justify-between gap-2">
                  <dt>Certification body</dt>
                  <dd className="text-foreground font-medium">
                    {cert.certBody}
                  </dd>
                </div>
              )}
              {cert?.certNumber && (
                <div className="flex justify-between gap-2">
                  <dt>Certificate no.</dt>
                  <dd className="text-foreground font-medium">
                    {cert.certNumber}
                  </dd>
                </div>
              )}
              {isoDay(cert?.certifiedAt) && (
                <div className="flex justify-between gap-2">
                  <dt>Certified</dt>
                  <dd className="text-foreground font-medium tabular-nums">
                    {isoDay(cert?.certifiedAt)}
                  </dd>
                </div>
              )}
              {isoDay(cert?.expiresAt) && (
                <div className="flex justify-between gap-2">
                  <dt>Valid until</dt>
                  <dd className="text-foreground font-medium tabular-nums">
                    {isoDay(cert?.expiresAt)}
                  </dd>
                </div>
              )}
            </dl>
          </Card>
        )}

        <p className="text-text-tertiary mt-6 text-center text-xs">
          Powered by Dataspace GovernanceOps AI · ISO/IEC 27001:2022
        </p>
      </div>
    </Section>
  );
}
