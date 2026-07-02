import { getTranslations } from "next-intl/server";
import {
  Shield,
  ArrowRight,
  FileText,
  FileCheck,
  AlertTriangle,
  Clock,
  Handshake,
  ClipboardCheck,
  FolderOpen,
  Gauge,
  Webhook,
} from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import {
  Section,
  PageHeader,
  Card,
  StatusChip,
  Progress,
} from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Link } from "@/i18n/navigation";
import { getDpdpReadiness } from "@/lib/governance/readiness-queries";
import type { ObligationStatus } from "@/lib/governance/dpdp-readiness";

export const dynamic = "force-dynamic";

const TONE: Record<ObligationStatus, "ok" | "bad" | "idle"> = {
  ok: "ok",
  gap: "bad",
  not_configured: "idle",
};
const STATUS_LABEL: Record<ObligationStatus, string> = {
  ok: "In place",
  gap: "Action needed",
  not_configured: "Not set up",
};
const ACTION_LABEL: Record<ObligationStatus, string> = {
  ok: "View",
  gap: "Resolve",
  not_configured: "Set up",
};
// Status dot colour (the register reads at a glance even before the pill).
const DOT: Record<ObligationStatus, string> = {
  ok: "bg-success",
  gap: "bg-danger",
  not_configured: "bg-muted-foreground/40",
};
// Accountable function per statutory duty (derived, not stored) — the register's
// "owner" column. Falls back to the DPO, who is accountable for the programme.
const OWNER: Record<string, string> = {
  notice: "DPO",
  consent: "DPO",
  processors: "Legal",
  breach: "Security",
  retention: "DPO",
  dsr: "DPO",
  dpo: "Management",
  grievance: "DPO",
  nomination: "DPO",
  children: "DPO",
  sdf: "DPO",
  crossborder: "Legal",
};

// Compact console launcher (bottom toolbar). Each tile deep-links to its console.
const CONSOLES = [
  { href: "/governance/dpr", label: "Data Requests", icon: ClipboardCheck },
  { href: "/governance/notice", label: "Notice", icon: FileText },
  { href: "/governance/consent", label: "Consent", icon: FileCheck },
  {
    href: "/governance/consent-manager",
    label: "Consent Mgr",
    icon: Webhook,
  },
  { href: "/governance/processors", label: "Processors", icon: Handshake },
  { href: "/governance/incidents", label: "Breach", icon: AlertTriangle },
  { href: "/governance/retention", label: "Retention", icon: Clock },
  { href: "/governance/dpia", label: "Records", icon: FolderOpen },
  { href: "/audit-readiness", label: "Audit & Trust", icon: Gauge },
];

/**
 * Governance landing (GOV-IA) — register-table layout: a KPI ribbon, the full
 * DPDP-obligations register (section · duty · owner · status · action) with a
 * row-level deep link per duty, and a compact console launcher toolbar.
 */
export default async function GovernancePage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        title={t("Nav.governance")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const { obligations, summary } = await getDpdpReadiness(user.orgId);
  const pct =
    summary.total > 0 ? Math.round((summary.ok / summary.total) * 100) : 0;
  const barTone = pct >= 80 ? "ok" : pct >= 50 ? "primary" : "bad";
  const conditionalCount = obligations.filter((o) => o.conditional).length;

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP"
        icon={<Shield className="h-3.5 w-3.5" />}
        title="Governance"
        subtitle="The register of your mandatory DPDP duties — owner, status and the next action for each."
      />

      {/* ── KPI ribbon ── */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            DPDP readiness
          </p>
          <div className="mt-1 mb-2 flex items-baseline gap-1">
            <span className="text-3xl font-extrabold tabular-nums">{pct}</span>
            <span className="text-muted-foreground text-lg font-semibold">
              %
            </span>
          </div>
          <Progress value={pct} tone={barTone} />
        </Card>
        <Card>
          <p className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            In place
          </p>
          <div className="text-success mt-1 text-3xl font-extrabold tabular-nums">
            {summary.ok}
            <span className="text-muted-foreground text-lg font-semibold">
              /{summary.total}
            </span>
          </div>
        </Card>
        <Card>
          <p className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            Need attention
          </p>
          <div
            className={`mt-1 text-3xl font-extrabold tabular-nums ${
              summary.open > 0 ? "text-danger" : ""
            }`}
          >
            {summary.open}
          </div>
        </Card>
        <Card>
          <p className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            Conditional
          </p>
          <div className="mt-1 text-3xl font-extrabold tabular-nums">
            {conditionalCount}
          </div>
        </Card>
      </div>

      {/* ── Obligations register ── */}
      <Card className="mt-6 p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <h2 className="text-sm font-semibold">DPDP obligations register</h2>
          <span className="text-text-tertiary text-xs tabular-nums">
            {summary.total} duties · {summary.ok} in place · {summary.open} open
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary border-border border-y text-left text-xs">
              <tr>
                <th className="px-4 py-2 font-medium">§</th>
                <th className="px-3 py-2 font-medium">Duty</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-4 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {obligations.map((o) => (
                <tr
                  key={o.key}
                  className="border-border hover:bg-surface/60 border-b transition last:border-0"
                >
                  <td className="text-text-tertiary px-4 py-3 align-top text-xs whitespace-nowrap tabular-nums">
                    {o.section}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <div className="flex items-center gap-2 font-medium">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${DOT[o.status]}`}
                        aria-hidden="true"
                      />
                      {o.label}
                      {o.conditional ? (
                        <span className="border-border text-text-tertiary rounded-full border px-1.5 py-px text-[10px] font-normal">
                          conditional
                        </span>
                      ) : null}
                    </div>
                    <div className="text-text-tertiary mt-0.5 max-w-md truncate pl-4 text-xs">
                      {o.detail}
                    </div>
                  </td>
                  <td className="text-muted-foreground px-3 py-3 align-top text-xs whitespace-nowrap">
                    {OWNER[o.key] ?? "DPO"}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <StatusChip tone={TONE[o.status]}>
                      {STATUS_LABEL[o.status]}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3 text-right align-top">
                    <Link
                      href={o.href}
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        o.status === "ok"
                          ? "text-muted-foreground hover:text-primary"
                          : "text-primary hover:underline"
                      }`}
                    >
                      {ACTION_LABEL[o.status]}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── Console launcher toolbar ── */}
      <h2 className="mt-8 mb-3 text-sm font-semibold">Consoles</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {CONSOLES.map((c) => (
          <Link key={c.href} href={c.href} className="group">
            <Card className="group-hover:border-primary/40 flex h-full flex-col items-center gap-2 py-4 text-center transition">
              <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
                <c.icon className="h-5 w-5" />
              </span>
              <span className="text-xs font-medium">{c.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </Section>
  );
}
