import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getDashboardData } from "@/lib/compliance/dashboard";
import { getTrustScoreForOrg } from "@/lib/program/trust-score";
import { Card, Section, Progress } from "@/components/ui";
import { GaugeRing } from "@/components/ui-kit";
import { ShieldCheck, Award, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated Trust Center share. Shows only the sections the org
 * opted into via TrustShare. No auth — readable by anyone with the token.
 */
export default async function PublicTrustPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.trustShare.findUnique({ where: { token } });
  if (!share || !share.enabled) notFound();

  const [org, trust, dash, approvedPolicies] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: share.orgId },
      select: { name: true },
    }),
    getTrustScoreForOrg(share.orgId),
    getDashboardData(share.orgId),
    prisma.approvalRequest.count({
      where: {
        targetType: "policy",
        status: "approved",
        workflow: { orgId: share.orgId },
      },
    }),
  ]);

  const show = (s: string) => share.sections.includes(s);

  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {org?.name ?? "Organisation"} · Trust Center
            </h1>
            <p className="text-muted-foreground text-sm">
              Compliance posture, shared publicly.
            </p>
          </div>
        </div>

        {show("status") && (
          <Card className="mt-6 flex items-center gap-6">
            <GaugeRing pct={trust.score} size={108}>
              <div className="text-center">
                <span className="block text-2xl font-semibold tabular-nums">
                  {trust.score}
                </span>
                <span className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                  Trust Score
                </span>
              </div>
            </GaugeRing>
            <div className="min-w-0 flex-1 space-y-2">
              {dash.frameworks.map((f) => (
                <div key={f.key} className="flex items-center gap-3">
                  <span className="w-28 truncate text-[13px] font-medium">
                    {f.name}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Progress value={f.score} />
                  </div>
                  <span className="w-9 text-right text-[13px] font-semibold tabular-nums">
                    {f.score}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {show("certifications") && (
            <Card>
              <Award className="text-primary h-5 w-5" aria-hidden="true" />
              <h2 className="mt-2 font-bold">Certifications</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {trust.readiness >= 80
                  ? "Readiness certified."
                  : "Working toward certification."}
              </p>
            </Card>
          )}
          {show("policies") && (
            <Card>
              <FileText className="text-primary h-5 w-5" aria-hidden="true" />
              <h2 className="mt-2 font-bold">Policies</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {approvedPolicies} approved{" "}
                {approvedPolicies === 1 ? "policy" : "policies"}.
              </p>
            </Card>
          )}
        </div>

        <p className="text-text-tertiary mt-6 text-center text-xs">
          Powered by Dataspace GovernanceOps AI
        </p>
      </div>
    </Section>
  );
}
