import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, Button, Card, StatusChip, PageHeader } from "@/components/ui";
import { ShieldAlert } from "lucide-react";
import {
  CERTIN_REPORT_HOURS,
  INCIDENT_TIMELINE_PHASES,
  CERTIN_EVIDENCE_TYPES,
} from "@/lib/sebi/incident";
import { SebiIncidentReport } from "./SebiIncidentReport";

export const dynamic = "force-dynamic";

export default async function SebiIncidentTimelinePage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Incident timeline"
          icon={<ShieldAlert className="h-3.5 w-3.5" />}
          title="CERT-In Incident Timeline"
          subtitle="Add SEBI CSCRF to your plan to use the CERT-In incident-response timeline and evidence checklist."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  return (
    <Section>
      <PageHeader
        eyebrow="Incident timeline"
        icon={<ShieldAlert className="h-3.5 w-3.5" />}
        title="CERT-In Incident Timeline"
        subtitle={
          <>
            SEBI CSCRF requires reporting cyber incidents to CERT-In and the
            Exchange within{" "}
            <strong>{CERTIN_REPORT_HOURS} hours of detection</strong> — far
            tighter than the DPDP 72-hour Board clock. Use this as the response
            playbook, and log an incident below to start the CERT-In clock.
          </>
        }
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      {/* Report an incident in place (no redirect out of the SEBI workspace) */}
      <SebiIncidentReport />

      {/* Response timeline */}
      <h2 className="mt-8 text-lg font-semibold">Response timeline</h2>
      <ol className="mt-3 flex flex-col gap-2">
        {INCIDENT_TIMELINE_PHASES.map((p, i) => (
          <li key={p.key}>
            <Card>
              <div className="flex items-start gap-3">
                <span className="bg-primary/10 text-primary grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{p.label}</p>
                    <StatusChip
                      tone={p.key === "report_certin" ? "risk" : "idle"}
                    >
                      {p.target}
                    </StatusChip>
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {p.description}
                  </p>
                  <p className="text-text-tertiary mt-1 text-[11px]">
                    {p.standardCodes.join(", ")}
                  </p>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      {/* Evidence checklist */}
      <h2 className="mt-8 text-lg font-semibold">Evidence to preserve</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CERTIN_EVIDENCE_TYPES.map((e) => (
          <Card key={e.key}>
            <p className="font-medium">{e.label}</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {e.description}
            </p>
            <p className="text-text-tertiary mt-1 text-[11px]">
              {e.standardCodes.join(", ")}
            </p>
          </Card>
        ))}
      </div>
    </Section>
  );
}
