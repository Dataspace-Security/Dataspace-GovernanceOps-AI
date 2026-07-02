import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { getDsrRequest } from "@/lib/dsr/queries";
import { Card, PageHeader, Section, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { Inbox } from "lucide-react";
import { DprWorkflow } from "./DprWorkflow";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  access: "Access",
  correction: "Correction",
  erasure: "Erasure",
  nomination: "Nomination",
  consent_withdrawal: "Consent withdrawal",
  grievance: "Grievance",
};

export default async function DprDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  if (!user.orgId || !(await hasPlanFeature(user.orgId, "governance"))) {
    redirect(`/${locale}/dashboard`);
  }
  const { id } = await params;
  const req = await getDsrRequest(id, user.orgId);
  if (!req) notFound();

  const closed = !!req.closedAt;

  return (
    <Section>
      <Link
        href="/governance/dpr"
        className="text-muted-foreground text-sm hover:underline"
      >
        ← All requests
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow="Data principal request"
        icon={<Inbox className="h-3.5 w-3.5" />}
        title={<>{TYPE_LABEL[req.type] ?? req.type} request</>}
        subtitle={
          <>
            {req.principalName} · {req.principalEmail} · filed{" "}
            {req.createdAt.toISOString().slice(0, 10)}
          </>
        }
        actions={
          <span className="flex items-center gap-2">
            {/* S46-1: email-OTP identity verification — only meaningful for
                public-portal intake; manual/system requests aren't OTP-verified. */}
            {req.source === "portal" && (
              <StatusChip tone={req.identityVerified ? "ok" : "idle"}>
                {req.identityVerified ? "Identity verified" : "Unverified"}
              </StatusChip>
            )}
            <StatusChip tone={closed ? "idle" : "risk"}>
              {req.status.replace("_", " ")}
            </StatusChip>
          </span>
        }
      />

      <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-3">
          <Card>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Request details
            </p>
            <p className="mt-2 text-sm whitespace-pre-wrap">
              {req.details || "No additional details provided."}
            </p>
            <p className="text-text-tertiary mt-3 text-xs">
              SLA due {req.slaDueAt.toISOString().slice(0, 10)} · source{" "}
              {req.source}
              {req.verifiedAt &&
                ` · verified ${req.verifiedAt.toISOString().slice(0, 10)}`}
            </p>
            {/* S46-3: §13 escalation record */}
            {req.dpbEscalatedAt && (
              <p className="text-warning mt-2 text-xs font-medium">
                Escalated to the Data Protection Board on{" "}
                {req.dpbEscalatedAt.toISOString().slice(0, 10)}
                {req.dpbReference && ` · ref: ${req.dpbReference}`}
              </p>
            )}
          </Card>

          <Card>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Timeline
            </p>
            <ol className="mt-3 space-y-2.5">
              {req.events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="bg-primary mt-1.5 h-2 w-2 shrink-0 rounded-full" />
                  <div className="min-w-0">
                    <span className="font-medium capitalize">
                      {e.action.replace("_", " ")}
                    </span>
                    {e.note && (
                      <span className="text-muted-foreground"> — {e.note}</span>
                    )}
                    <span className="text-text-tertiary block text-[11px]">
                      {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {!closed && (
          <DprWorkflow
            id={req.id}
            status={req.status}
            type={req.type}
            dpbEscalated={!!req.dpbEscalatedAt}
            dpbReference={req.dpbReference}
          />
        )}
      </div>
    </Section>
  );
}
