import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature } from "@/lib/billing";
import { hasRole } from "@/lib/utils";
import { getAuditReadiness } from "@/lib/program/audit-readiness";
import {
  Card,
  Section,
  Button,
  Progress,
  StatusChip,
  PageHeader,
} from "@/components/ui";
import { emailEnabled } from "@/lib/mail";
import { ClipboardCheck, Lock } from "lucide-react";
import { AuditPackControls } from "./AuditPackControls";
import { AuditPackShareManager } from "./AuditPackShareManager";
import { AuditPackScheduleCard } from "./AuditPackScheduleCard";

export const dynamic = "force-dynamic";

const METRICS = [
  { key: "controlsTested", label: "Controls Tested" },
  { key: "evidenceComplete", label: "Evidence Complete" },
  { key: "policiesApproved", label: "Policies Approved" },
] as const;

export default async function AuditReadinessPage() {
  const user = await requireUser();
  const gated =
    !user.orgId || !(await hasPlanFeature(user.orgId, "governance"));

  if (gated) {
    return (
      <Section>
        <PageHeader
          eyebrow="Audit preparedness"
          icon={<ClipboardCheck className="h-3.5 w-3.5" />}
          title="Audit Readiness"
        />
        <Card className="mt-8 flex flex-col items-center text-center">
          <span className="bg-accent text-primary grid h-11 w-11 place-items-center rounded-xl">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-muted-foreground mt-4 max-w-sm text-sm">
            Audit Readiness is available on Professional and above. Upgrade to
            track per-framework audit preparedness.
          </p>
          <Button href="/pricing" className="mt-5">
            See plans
          </Button>
        </Card>
      </Section>
    );
  }

  const orgId = user.orgId!;
  const isAdmin = hasRole(user.role, "ADMIN");
  const [rows, shares, schedule] = await Promise.all([
    getAuditReadiness(orgId),
    isAdmin
      ? prisma.auditPackShare.findMany({
          where: { orgId },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? prisma.auditPackSchedule.findUnique({ where: { orgId } })
      : Promise.resolve(null),
  ]);
  // Audit Readiness here is the DPDP / core workspace view — SEBI CSCRF has its
  // own workspace, so its crosswalked readiness row is excluded.
  const frameworkRows = rows.filter((r) => r.framework !== "sebi_cscrf");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <Section>
      <PageHeader
        eyebrow="Audit preparedness"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title="Audit Readiness"
        subtitle="How audit-ready you are across each framework — controls tested, evidence collected and policies approved."
        actions={<AuditPackControls />}
      />

      {isAdmin && (
        <AuditPackShareManager
          baseUrl={baseUrl}
          initialShares={shares.map((s) => ({
            id: s.id,
            label: s.label,
            token: s.token,
            enabled: s.enabled,
            framework: s.framework,
            expiresAt: s.expiresAt ? s.expiresAt.toISOString() : null,
            lastAccessedAt: s.lastAccessedAt
              ? s.lastAccessedAt.toISOString()
              : null,
          }))}
        />
      )}

      {isAdmin && (
        <AuditPackScheduleCard
          emailConfigured={emailEnabled}
          initial={{
            enabled: schedule?.enabled ?? false,
            cadence: schedule?.cadence ?? "monthly",
            framework: schedule?.framework ?? null,
            recipients: schedule?.recipients ?? [],
            lastRunAt: schedule?.lastRunAt
              ? schedule.lastRunAt.toISOString()
              : null,
          }}
        />
      )}

      {frameworkRows.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center text-center">
          <p className="text-muted-foreground max-w-sm text-sm">
            No assessment yet. Run one to measure audit readiness.
          </p>
          <Button href="/compliance" className="mt-5">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Start an assessment
          </Button>
        </Card>
      ) : (
        <div className="mt-8 grid gap-3 lg:grid-cols-2">
          {frameworkRows.map((r) => {
            const tone =
              r.auditReady >= 80 ? "ok" : r.auditReady >= 50 ? "risk" : "bad";
            return (
              <Card key={r.framework}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">{r.name}</h2>
                  <StatusChip tone={tone}>
                    {r.auditReady}% audit ready
                  </StatusChip>
                </div>
                <div className="mt-4 space-y-3">
                  {METRICS.map((m) => (
                    <div key={m.key} className="flex items-center gap-3">
                      <span className="text-muted-foreground w-36 text-[13px]">
                        {m.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Progress value={r[m.key]} />
                      </div>
                      <span className="w-9 text-right text-[13px] font-semibold tabular-nums">
                        {r[m.key]}%
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Section>
  );
}
