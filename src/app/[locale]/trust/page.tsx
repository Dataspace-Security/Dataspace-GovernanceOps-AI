import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature } from "@/lib/billing";
import { getDashboardData } from "@/lib/compliance/dashboard";
import { getProgramHealth } from "@/lib/program/queries";
import { getTrustScoreForOrg } from "@/lib/program/trust-score";
import {
  Card,
  Section,
  Button,
  StatusChip,
  Progress,
  PageHeader,
} from "@/components/ui";
import { GaugeRing } from "@/components/ui-kit";
import {
  ShieldCheck,
  Award,
  FileText,
  Presentation,
  Lock,
  FileDown,
  Package,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { hasRole } from "@/lib/utils";
import { TrustShareControl } from "./TrustShareControl";

export const dynamic = "force-dynamic";

export default async function TrustCenterPage() {
  const user = await requireUser();
  const gated =
    !user.orgId || !(await hasPlanFeature(user.orgId, "governance"));

  if (gated) {
    return (
      <Section>
        <PageHeader
          eyebrow="Compliance posture"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          title="Trust Center"
        />
        <Card className="mt-8 flex flex-col items-center text-center">
          <span className="bg-accent text-primary grid h-11 w-11 place-items-center rounded-xl">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-muted-foreground mt-4 max-w-sm text-sm">
            The Trust Center is available on Professional and above. Showcase
            your compliance posture, policies and certifications in one place.
          </p>
          <Button href="/pricing" className="mt-5">
            See plans
          </Button>
        </Card>
      </Section>
    );
  }

  const orgId = user.orgId!;
  const [trust, health, dash, approvedPolicies, org] = await Promise.all([
    getTrustScoreForOrg(orgId),
    getProgramHealth(orgId),
    getDashboardData(orgId),
    prisma.approvalRequest.count({
      where: { targetType: "policy", status: "approved", workflow: { orgId } },
    }),
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
  ]);

  const isAdmin = hasRole(user.role, "ADMIN");
  const share = isAdmin
    ? await prisma.trustShare.findUnique({ where: { orgId } })
    : null;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const auditReady = trust.readiness >= 80;
  const healthTone =
    health.status === "healthy"
      ? "ok"
      : health.status === "attention"
        ? "risk"
        : "bad";

  return (
    <Section>
      <PageHeader
        eyebrow="Compliance posture"
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        title="Trust Center"
        subtitle={`${org?.name ?? "Your organisation"} · compliance posture at a glance`}
        actions={
          <>
            <a
              href="/api/audit-pack.pdf"
              className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Generate audit pack
            </a>
            <a
              href="/api/audit-pack.zip"
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-4 py-2 text-sm font-semibold"
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              Download ZIP
            </a>
          </>
        }
      />

      {/* Compliance status */}
      <Card className="mt-8 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-8">
        <GaugeRing pct={trust.score} size={120}>
          <div className="text-center">
            <span className="block text-2xl font-semibold tabular-nums">
              {trust.score}
            </span>
            <span className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
              Trust Score
            </span>
          </div>
        </GaugeRing>
        <div className="min-w-0 flex-1">
          <StatusChip tone={healthTone}>
            {health.status === "healthy"
              ? "🟢 Healthy"
              : health.status === "attention"
                ? "🟡 Attention required"
                : "🔴 Critical"}
          </StatusChip>
          <div className="mt-4 space-y-2">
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
        </div>
      </Card>

      {/* Certifications · Policies · Board Report */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="flex flex-col">
          <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
            <Award className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 font-bold">Certifications</h2>
          <p className="text-muted-foreground mt-1 flex-1 text-sm">
            {auditReady
              ? "Your readiness certificate is available."
              : "Reach 80% readiness to unlock your readiness certificate."}
          </p>
          {auditReady && (
            // eslint-disable-next-line @next/next/no-html-link-for-pages -- API PDF download
            <a
              href="/api/compliance/readiness-cert"
              className="rounded-btn border-border hover:bg-surface-muted mt-4 inline-flex items-center gap-1.5 border px-4 py-2 text-sm font-semibold"
            >
              Readiness certificate
            </a>
          )}
        </Card>

        <Card className="flex flex-col">
          <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 font-bold">Policies</h2>
          <p className="text-muted-foreground mt-1 flex-1 text-sm">
            {approvedPolicies} approved{" "}
            {approvedPolicies === 1 ? "policy" : "policies"} on file.
          </p>
          <Link
            href="/approvals"
            className="text-primary mt-4 inline-flex items-center gap-1 text-sm font-semibold"
          >
            View policies
          </Link>
        </Card>

        <Card className="flex flex-col">
          <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
            <Presentation className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 font-bold">Board Report</h2>
          <p className="text-muted-foreground mt-1 flex-1 text-sm">
            Share the latest board-ready compliance summary.
          </p>
          <Link
            href="/board"
            className="text-primary mt-4 inline-flex items-center gap-1 text-sm font-semibold"
          >
            Open Board Portal
          </Link>
        </Card>
      </div>

      {isAdmin && (
        <TrustShareControl
          baseUrl={baseUrl}
          initial={{
            token: share?.token ?? null,
            enabled: share?.enabled ?? false,
            sections: share?.sections ?? [],
          }}
        />
      )}
    </Section>
  );
}
