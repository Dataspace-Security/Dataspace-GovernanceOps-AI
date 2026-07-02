import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Card, Button, StatusChip, Badge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft } from "lucide-react";
import { ISO_27001_ANNEX_A, ISO_THEME } from "@/lib/iso/catalog";
import { evidenceFreshness } from "@/lib/iso/control-file";
import { riskScore, riskBand } from "@/lib/iso/risk";
import { IsoControlEvidencePanel } from "./IsoControlEvidencePanel";

export const dynamic = "force-dynamic";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export default async function IsoControlFilePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = decodeURIComponent(rawCode);
  const control = ISO_27001_ANNEX_A.find((c) => c.code === code);
  if (!control) notFound();

  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">{code}</h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const now = new Date();
  const [entry, evidenceRows, risks, internalFindings, externalFindings] =
    await Promise.all([
      prisma.isoSoaEntry.findUnique({
        where: { orgId_controlCode: { orgId, controlCode: code } },
      }),
      prisma.isoControlEvidence.findMany({
        where: { orgId, controlCode: code },
        orderBy: { createdAt: "asc" },
      }),
      prisma.isoRiskItem.findMany({
        where: { orgId, controlCodes: { has: code } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.isoAuditFinding.findMany({
        where: { audit: { orgId }, controlCode: code },
        orderBy: { createdAt: "desc" },
        include: { audit: { select: { title: true } } },
      }),
      prisma.auditFinding.findMany({
        where: { orgId, framework: "iso_27001", controlCode: code },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const evidence = evidenceRows.map((ev) => ({
    id: ev.id,
    label: ev.label,
    url: ev.url,
    note: ev.note,
    source: ev.source,
    validUntil: iso(ev.validUntil),
    freshness: evidenceFreshness(ev.validUntil, now),
  }));

  const applicable = entry ? entry.applicable : true;
  const openFindings =
    internalFindings.filter(
      (f) => f.status !== "verified" && f.status !== "closed",
    ).length + externalFindings.filter((f) => f.status !== "resolved").length;

  return (
    <Section>
      <Link
        href="/iso/soa"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> Statement of Applicability
      </Link>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <span className="font-mono">{control.code}</span> ·{" "}
            {ISO_THEME[control.theme].label} ({ISO_THEME[control.theme].annex})
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            {control.title}
          </h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
            {control.intent}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusChip tone={applicable ? "ok" : "idle"}>
            {applicable ? "Applicable" : "Excluded"}
          </StatusChip>
          {openFindings > 0 && (
            <StatusChip tone="bad">{openFindings} open finding(s)</StatusChip>
          )}
        </div>
      </div>

      {/* ── SoA status ── */}
      <Card className="mt-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Meta label="Status" value={entry?.status ?? "planned"} />
          <Meta label="Owner" value={entry?.owner || "—"} />
          <Meta
            label="Updated"
            value={entry ? iso(entry.updatedAt) || "—" : "—"}
          />
        </div>
        <p className="text-muted-foreground mt-3 text-xs font-semibold tracking-wide uppercase">
          Justification
        </p>
        <p className="mt-1 text-sm">
          {entry?.justification?.trim() ? (
            entry.justification
          ) : (
            <span className="text-warning">
              No justification yet — add one in the SoA editor.
            </span>
          )}
        </p>
        <Link href="/iso/soa" className="mt-3 inline-block">
          <Button size="sm" variant="secondary">
            Edit in SoA
          </Button>
        </Link>
      </Card>

      {/* ── Evidence ── */}
      <Card className="mt-5">
        <IsoControlEvidencePanel controlCode={code} items={evidence} />
      </Card>

      {/* ── Linked risks ── */}
      <h2 className="mt-8 text-lg font-bold">
        Risks treated by this control ({risks.length})
      </h2>
      {risks.length === 0 ? (
        <p className="text-muted-foreground mt-1 text-sm">
          No risk in the register currently maps to {code}.
        </p>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          {risks.map((r) => {
            const score = riskScore(r.likelihood, r.impact);
            return (
              <Card
                key={r.id}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <span className="min-w-0 flex-1 text-sm font-medium">
                  {r.title}
                </span>
                <Badge
                  variant={
                    riskBand(score) === "low"
                      ? "neutral"
                      : riskBand(score) === "medium"
                        ? "warning"
                        : "danger"
                  }
                >
                  {score} · {riskBand(score)}
                </Badge>
                <span className="text-muted-foreground text-xs capitalize">
                  {r.treatment} · {r.status}
                </span>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Findings against this control ── */}
      <h2 className="mt-8 text-lg font-bold">
        Findings against this control (
        {internalFindings.length + externalFindings.length})
      </h2>
      {internalFindings.length + externalFindings.length === 0 ? (
        <p className="text-muted-foreground mt-1 text-sm">
          No internal-audit or external-auditor findings reference {code}.
        </p>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          {internalFindings.map((f) => (
            <Card key={f.id} className="flex flex-wrap items-center gap-3 py-3">
              <Badge variant="neutral">Internal · {f.audit.title}</Badge>
              <Badge
                variant={
                  f.type === "major"
                    ? "danger"
                    : f.type === "minor"
                      ? "warning"
                      : "neutral"
                }
              >
                {f.type}
              </Badge>
              <span className="min-w-0 flex-1 text-sm">{f.description}</span>
              <span className="text-muted-foreground text-xs">{f.status}</span>
            </Card>
          ))}
          {externalFindings.map((f) => (
            <Card key={f.id} className="flex flex-wrap items-center gap-3 py-3">
              <Badge variant="default">External auditor</Badge>
              <Badge
                variant={
                  f.severity === "high"
                    ? "danger"
                    : f.severity === "medium"
                      ? "warning"
                      : "neutral"
                }
              >
                {f.severity}
              </Badge>
              <span className="min-w-0 flex-1 text-sm">{f.title}</span>
              <span className="text-muted-foreground text-xs">{f.status}</span>
            </Card>
          ))}
        </div>
      )}
    </Section>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
        {label}
      </p>
      <p className="text-sm font-semibold capitalize">{value}</p>
    </div>
  );
}
