import { prisma } from "@/lib/prisma";
import { getAuditPack } from "@/lib/compliance/audit-pack";
import { isShareActive } from "@/lib/compliance/audit-pack-share";
import { Card, Section, Progress } from "@/components/ui";
import { GaugeRing } from "@/components/ui-kit";
import { ShieldCheck, FileDown, Clock, Link2Off } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated Audit Pack landing (Sprint 35). Branded posture
 * preview + a Download PDF button, gated by a tokenised share link. No login;
 * inactive/expired tokens get a calm message rather than a raw 404.
 */
export default async function PublicAuditPackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.auditPackShare.findUnique({ where: { token } });

  if (!isShareActive(share)) {
    return (
      <Section>
        <Card className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
          <span className="bg-surface-muted text-muted-foreground grid h-11 w-11 place-items-center rounded-xl">
            <Link2Off className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold">This link isn’t available</h1>
          <p className="text-muted-foreground mt-2 max-w-sm text-sm">
            The audit pack link has expired or been revoked. Please ask the
            organisation for a current link.
          </p>
        </Card>
      </Section>
    );
  }

  // Stamp access (best-effort; never block the view).
  await prisma.auditPackShare
    .update({ where: { token }, data: { lastAccessedAt: new Date() } })
    .catch(() => {});

  const pack = await getAuditPack(share!.orgId, {
    framework: share!.framework,
    includeActivity: false,
  });

  const expiry = share!.expiresAt
    ? new Date(share!.expiresAt).toISOString().slice(0, 10)
    : null;

  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {pack.org} · DPDP Audit Pack
            </h1>
            <p className="text-muted-foreground text-sm">
              {pack.scope.frameworkLabel} · compliance posture, shared for
              review.
            </p>
          </div>
        </div>

        <Card className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
          <GaugeRing pct={pack.summary.trustScore} size={120}>
            <div className="text-center">
              <span className="block text-2xl font-semibold tabular-nums">
                {pack.summary.trustScore}
              </span>
              <span className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
                Trust Score
              </span>
            </div>
          </GaugeRing>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {pack.summary.auditReadyAvg}%
                </p>
                <p className="text-muted-foreground text-xs">
                  Audit-ready (avg)
                </p>
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {pack.summary.openItems}
                </p>
                <p className="text-muted-foreground text-xs">Open items</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {pack.frameworks.map((f) => (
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
          </div>
        </Card>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <a
            href={`/api/audit-pack/${token}`}
            className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </a>
          {expiry && (
            <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Link expires {expiry}
            </span>
          )}
        </div>

        <p className="text-text-tertiary mt-6 text-center text-xs">
          Powered by Dataspace GovernanceOps AI · not legal advice
        </p>
      </div>
    </Section>
  );
}
