import { Link } from "@/i18n/navigation";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, Card, StatusChip, PageHeader } from "@/components/ui";
import { CalendarDays } from "lucide-react";
import { scopeObligations, cadenceForCategory } from "@/lib/sebi/obligations";
import { getSebiCategory } from "@/lib/sebi/assessment";
import { SEBI_RE_CATEGORIES, type SebiReCategory } from "@/lib/sebi/profile";
import {
  buildCalendar,
  groupByMonth,
  deadlineEntries,
  mergeEntries,
  type CalendarInput,
  type DiscreteDeadline,
} from "@/lib/sebi/calendar";
import { vaptDeadlines } from "@/lib/sebi/vapt";
import { cyberAuditDeadlines } from "@/lib/sebi/cyber-audit";

export const dynamic = "force-dynamic";

const CADENCE_LABEL: Record<string, string> = {
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  annual: "Annual",
};

export default async function SebiCalendarPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Compliance calendar"
          icon={<CalendarDays className="h-3.5 w-3.5" />}
          title="SEBI Compliance Calendar"
          subtitle="Add SEBI CSCRF to your plan to see your upcoming compliance calendar."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const records = await prisma.sebiObligationRecord.findMany({
    where: { orgId },
  });
  const byKey = new Map(records.map((r) => [r.obligationKey, r]));
  const now = new Date();

  // The calendar is scoped by RE category, so an RE profile is a precondition —
  // never assume MII (the widest, most onerous scope) for an unprofiled org.
  const category: SebiReCategory | null = await getSebiCategory(orgId).catch(
    () => null,
  );
  if (!category) redirect(`/${await getLocale()}/sebi/profile`);
  const categoryLabel =
    SEBI_RE_CATEGORIES.find((c) => c.key === category)?.label ?? category;

  const rows: CalendarInput[] = scopeObligations(category).map((o) => ({
    key: o.key,
    title: o.title,
    cadence: cadenceForCategory(o, category),
    standardCodes: o.standardCodes,
    owner: byKey.get(o.key)?.owner ?? o.owner,
    lastCompletedAt: byKey.get(o.key)?.lastCompletedAt ?? null,
  }));

  // One-off statutory deadlines from the VAPT (Table-19) and cyber-audit
  // (Table-22) registers — only the not-yet-done ones (overdue items live in
  // the notification feed).
  const [vapts, audits] = await Promise.all([
    prisma.sebiVaptEngagement.findMany({
      where: { orgId, status: { not: "closed" } },
    }),
    prisma.sebiCyberAudit.findMany({
      where: { orgId, status: { not: "closed" } },
    }),
  ]);

  const deadlines: DiscreteDeadline[] = [];
  for (const v of vapts) {
    const input = {
      completedAt: v.completedAt,
      reportSubmittedAt: v.reportSubmittedAt,
      revalidatedAt: v.revalidatedAt,
      open: {
        critical: v.openCritical,
        high: v.openHigh,
        medium: v.openMedium,
        low: v.openLow,
      },
    };
    for (const d of vaptDeadlines(input, now)) {
      if (d.state === "done") continue;
      deadlines.push({
        key: `vapt-${v.id}-${d.label}`,
        title: v.title,
        source: d.label,
        owner: v.auditorName ?? "Security Engineering",
        dueAt: d.dueAt,
      });
    }
  }
  for (const a of audits) {
    const input = {
      completedAt: a.completedAt,
      reportSubmittedAt: a.reportSubmittedAt,
      followOnAuditAt: a.followOnAuditAt,
      open: {
        critical: a.openCritical,
        high: a.openHigh,
        medium: a.openMedium,
        low: a.openLow,
      },
    };
    for (const d of cyberAuditDeadlines(input, now)) {
      if (d.state === "done") continue;
      deadlines.push({
        key: `cyberaudit-${a.id}-${d.label}`,
        title: a.title,
        source: d.label,
        owner: a.auditorName ?? "CISO",
        dueAt: d.dueAt,
      });
    }
  }

  const months = groupByMonth(
    mergeEntries(
      buildCalendar(rows, now, 12),
      deadlineEntries(deadlines, now, 12),
    ),
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Compliance calendar"
        icon={<CalendarDays className="h-3.5 w-3.5" />}
        title="SEBI Compliance Calendar"
        subtitle={
          <>
            Upcoming CSCRF due dates over the next 12 months — recurring
            obligations (by cadence) plus one-off VAPT (Table 19) and
            cyber-audit (Table 22) statutory deadlines. Overdue items appear in
            your notifications.
            <span className="mt-2 block text-sm">
              Scoped to your RE category:{" "}
              <span className="text-foreground font-semibold">
                {categoryLabel}
              </span>
              .
            </span>
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/sebi/obligations">
              <Button variant="secondary">Obligation register</Button>
            </Link>
            <Link href="/sebi">
              <Button variant="secondary">Back to workspace</Button>
            </Link>
          </div>
        }
      />

      {months.length === 0 ? (
        <p className="text-muted-foreground mt-8">
          No scheduled obligations fall due in the next 12 months. Continuous
          and event-driven obligations are tracked in the register.
        </p>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {months.map((m) => (
            <div key={m.monthKey}>
              <h2 className="text-text-tertiary mb-2 text-xs font-semibold tracking-wide uppercase">
                {m.label}
              </h2>
              <div className="flex flex-col gap-2">
                {m.entries.map((e, i) => (
                  <Card key={`${e.key}-${i}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium">{e.title}</p>
                        <p className="text-text-tertiary mt-0.5 text-xs">
                          {[e.standardCodes.join(", "), e.owner]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip tone={e.cadence ? "idle" : "risk"}>
                          {e.cadence
                            ? (CADENCE_LABEL[e.cadence] ?? e.cadence)
                            : e.source}
                        </StatusChip>
                        <span className="text-sm font-medium whitespace-nowrap tabular-nums">
                          {e.dueAt.toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
