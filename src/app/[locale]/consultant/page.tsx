import { Gauge, ClipboardCheck, ShieldAlert, ArrowRight } from "lucide-react";
import {
  requireConsultant,
  listClients,
  getConsultantCapacity,
} from "@/lib/consultant";
import { getConsultantPortfolio } from "@/lib/consultant/portfolio";
import {
  Section,
  KPICard,
  Card,
  StatusChip,
  Badge,
  PageHeader,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ConsultantOnboard } from "./ConsultantOnboard";

const HUB_TONE = { ok: "ok", attention: "risk", critical: "bad" } as const;
const HUB_LABEL = {
  ok: "On track",
  attention: "Attention",
  critical: "Critical",
} as const;
const STATE_RANK = { critical: 2, attention: 1, ok: 0 } as const;

export const dynamic = "force-dynamic";

export default async function ConsultantPage() {
  const user = await requireConsultant();
  const [clients, portfolio] = await Promise.all([
    listClients(user.id, user.role),
    getConsultantPortfolio(user.id, user.role),
  ]);
  // Super Admins act uncapped; consultants see their real cap.
  const capacity =
    user.role === "SUPER_ADMIN"
      ? { activeClients: clients.length, maxClients: null }
      : await getConsultantCapacity(user.id);

  const scored = clients.filter((c) => c.readiness !== null);
  const avgReadiness = scored.length
    ? Math.round(
        scored.reduce((s, c) => s + (c.readiness ?? 0), 0) / scored.length,
      )
    : 0;

  // Merge each client (always present) with its operational portfolio row, so a
  // client lacking governance data is never dropped — its portfolio fields are
  // simply undefined and render as fallbacks. Sorted attention-first.
  const portMap = new Map(portfolio.rows.map((r) => [r.clientOrgId, r]));
  const merged = clients
    .map((c) => ({ ...c, ...portMap.get(c.clientOrgId) }))
    .sort(
      (a, b) =>
        STATE_RANK[b.state ?? "ok"] - STATE_RANK[a.state ?? "ok"] ||
        (b.attentionCount ?? 0) - (a.attentionCount ?? 0) ||
        b.openGaps - a.openGaps ||
        a.clientName.localeCompare(b.clientName),
    );

  return (
    <Section>
      {/* Header — title + capacity meter + add-client action */}
      <PageHeader
        eyebrow="Consultant"
        icon={<Gauge className="h-3.5 w-3.5" />}
        title="Consultant workspace"
        subtitle="Manage your client engagements — run assessments, track readiness and deliver white-label reports."
        actions={<ConsultantOnboard capacity={capacity} />}
      />

      {/* Portfolio stat band — one row, no duplication */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          label="Clients at risk"
          value={portfolio.summary.clientsAtRisk}
          icon={<ShieldAlert className="h-5 w-5" />}
          variant={portfolio.summary.clientsAtRisk > 0 ? "warning" : "success"}
        />
        <KPICard
          label="Items needing attention"
          value={portfolio.summary.totalAttention}
          icon={<ClipboardCheck className="h-5 w-5" />}
          variant={portfolio.summary.totalAttention > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Avg readiness"
          value={`${avgReadiness}%`}
          icon={<Gauge className="h-5 w-5" />}
        />
        <KPICard
          label="Avg Trust Score"
          value={portfolio.summary.avgTrustScore}
          icon={<Gauge className="h-5 w-5" />}
          variant="primary"
        />
      </div>

      {/* Consolidated client list — every client once, attention-first */}
      <Card className="mt-8" padded={false}>
        <div className="border-border border-b px-5 py-3 text-sm font-semibold">
          Clients ({merged.length})
        </div>
        {merged.length === 0 ? (
          <p className="text-muted-foreground px-5 py-10 text-center text-sm">
            No clients yet. Use{" "}
            <span className="text-foreground font-medium">Add client</span>{" "}
            above to start delivering compliance.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
                  <th className="px-5 py-2 font-semibold">Client</th>
                  <th className="px-5 py-2 font-semibold">Status</th>
                  <th className="px-5 py-2 font-semibold">Readiness</th>
                  <th className="px-5 py-2 font-semibold">Gaps</th>
                  <th className="px-5 py-2 font-semibold">Attention</th>
                  <th className="px-5 py-2 font-semibold">DPR overdue</th>
                  <th className="px-5 py-2 font-semibold">Breaches overdue</th>
                  <th className="px-5 py-2 font-semibold">Trust</th>
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {merged.map((c) => (
                  <tr key={c.clientOrgId} className="hover:bg-surface-muted">
                    <td className="px-5 py-3">
                      <Link
                        href={`/consultant/${c.clientOrgId}`}
                        className="hover:text-primary font-medium"
                      >
                        {c.clientName}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        {c.lastAssessed
                          ? `Assessed ${c.lastAssessed}`
                          : "Not assessed"}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      {c.state ? (
                        <StatusChip tone={HUB_TONE[c.state]}>
                          {HUB_LABEL[c.state]}
                        </StatusChip>
                      ) : (
                        <StatusChip tone="idle">No data</StatusChip>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {c.readiness !== null ? (
                        <Badge
                          variant={
                            c.readiness >= 75
                              ? "success"
                              : c.readiness >= 45
                                ? "warning"
                                : "danger"
                          }
                        >
                          {c.readiness}%
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">
                          n/a
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {c.openGaps > 0 ? (
                        <Badge variant="neutral">{c.openGaps}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {c.attentionCount ?? "—"}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {c.dprOverdue ?? "—"}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {c.incidentsOverdue ?? "—"}
                    </td>
                    <td className="px-5 py-3 font-semibold tabular-nums">
                      {c.trustScore ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/consultant/${c.clientOrgId}`}
                        className="text-primary inline-flex items-center gap-1 text-xs font-semibold"
                      >
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Section>
  );
}
