import { Link } from "@/i18n/navigation";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { ListChecks } from "lucide-react";
import {
  computeNextDue,
  dueStatus,
  summarizeObligations,
  scopeObligations,
  cadenceForCategory,
} from "@/lib/sebi/obligations";
import { getSebiCategory } from "@/lib/sebi/assessment";
import { SEBI_RE_CATEGORIES, type SebiReCategory } from "@/lib/sebi/profile";
import { ObligationRegister, type ObligationRow } from "./ObligationRegister";

export const dynamic = "force-dynamic";

export default async function SebiObligationsPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Obligations"
          icon={<ListChecks className="h-3.5 w-3.5" />}
          title="SEBI Obligation Register"
          subtitle="Add SEBI CSCRF to your plan to track recurring statutory obligations."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const records = await prisma.sebiObligationRecord.findMany({
    where: { orgId },
    include: {
      evidence: {
        orderBy: { uploadedAt: "desc" },
        select: {
          id: true,
          kind: true,
          fileName: true,
          url: true,
          uploadedAt: true,
        },
      },
    },
  });
  const byKey = new Map(records.map((r) => [r.obligationKey, r]));
  const now = new Date();

  // The register is scoped by RE category, so an RE profile is a precondition —
  // never assume MII (the widest, most onerous scope) for an unprofiled org.
  const category: SebiReCategory | null = await getSebiCategory(orgId).catch(
    () => null,
  );
  if (!category) redirect(`/${await getLocale()}/sebi/profile`);
  const categoryLabel =
    SEBI_RE_CATEGORIES.find((c) => c.key === category)?.label ?? category;
  const obligations = scopeObligations(category);

  const rows: ObligationRow[] = obligations.map((o) => {
    const rec = byKey.get(o.key) ?? null;
    const last = rec?.lastCompletedAt ?? null;
    const cadence = cadenceForCategory(o, category);
    const next = computeNextDue(cadence, last);
    return {
      key: o.key,
      title: o.title,
      description: o.description,
      cadence,
      standardCodes: o.standardCodes,
      clause: o.clause,
      owner: rec?.owner ?? o.owner,
      lastCompletedAt: last ? last.toISOString() : null,
      nextDueAt: next ? next.toISOString() : null,
      status: dueStatus(cadence, last, now),
      evidence: (rec?.evidence ?? []).map((e) => ({
        id: e.id,
        kind: e.kind,
        label: e.fileName ?? e.url ?? "Evidence",
        url: e.url,
      })),
    };
  });

  const summary = summarizeObligations(
    obligations.map((o) => ({
      cadence: cadenceForCategory(o, category),
      lastCompletedAt: byKey.get(o.key)?.lastCompletedAt ?? null,
    })),
    now,
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Obligations"
        icon={<ListChecks className="h-3.5 w-3.5" />}
        title="SEBI Obligation Register"
        subtitle={
          <>
            Recurring CSCRF statutory obligations — VAPT, cyber audit, red
            teaming, resilience testing, SOC efficacy, threat-intel reporting,
            CCI self-assessment and more — with their cadence and due status.
            <span className="mt-2 block text-sm">
              Scoped to your RE category:{" "}
              <span className="text-foreground font-semibold">
                {categoryLabel}
              </span>{" "}
              — {obligations.length} applicable obligation
              {obligations.length === 1 ? "" : "s"}. Applicability and cadence
              follow the CSCRF Exemption Table (Tables 25/26) and the circular.
            </span>
          </>
        }
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KPICard
          label="Overdue"
          value={summary.overdue}
          variant={summary.overdue > 0 ? "danger" : "default"}
        />
        <KPICard
          label="Due soon"
          value={summary.dueSoon}
          variant={summary.dueSoon > 0 ? "warning" : "default"}
        />
        <KPICard label="Not started" value={summary.notStarted} />
        <KPICard label="On track" value={summary.ok} variant="success" />
        <KPICard
          label="Continuous / event"
          value={summary.ongoing + summary.event}
        />
      </div>

      <ObligationRegister rows={rows} />
    </Section>
  );
}
