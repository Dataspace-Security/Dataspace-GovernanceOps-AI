import { notFound } from "next/navigation";
import {
  FileText,
  FileSpreadsheet,
  BarChart3,
  ClipboardCheck,
} from "lucide-react";
import { requireOrg } from "@/lib/compliance/tenant";
import { buildReportModel } from "@/lib/compliance/report";
import { Badge, Card, Section, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<
  string,
  "success" | "warning" | "danger" | "neutral"
> = {
  Implemented: "success",
  Partial: "warning",
  "Not implemented": "danger",
  "N/A": "neutral",
};

export default async function AuditDashboard({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { orgId } = await requireOrg();
  const { id } = await params;
  const m = await buildReportModel(id, orgId);
  if (!m) notFound();

  // Group controls by category.
  const byCategory = new Map<string, typeof m.controls>();
  for (const c of m.controls) {
    const arr = byCategory.get(c.category) ?? [];
    arr.push(c);
    byCategory.set(c.category, arr);
  }

  return (
    <Section>
      <PageHeader
        eyebrow="Audit report"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title={m.company}
        subtitle={
          <>
            Control-by-control register · {m.counts.controls} controls ·{" "}
            {m.counts.evidence} evidence items
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/reports/${id}`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <BarChart3 className="h-4 w-4" /> Executive
            </Link>
            <a
              href={`/api/compliance/${id}/report.pdf?kind=detailed`}
              className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold"
            >
              <FileText className="h-4 w-4" /> Detailed PDF
            </a>
            <a
              href={`/api/compliance/${id}/report.xlsx`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </a>
          </div>
        }
      />

      <div className="mt-8 space-y-8">
        {[...byCategory.entries()].map(([category, controls]) => (
          <section key={category}>
            <h2 className="mb-3 text-lg font-bold">{category}</h2>
            <Card padded={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground bg-surface-muted text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">Code</th>
                    <th className="px-2 py-2">Control</th>
                    <th className="px-2 py-2">DPDP Ref</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Score</th>
                    <th className="px-4 py-2">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {controls.map((c) => {
                    const ev = c.items.reduce((n, i) => n + i.evidenceCount, 0);
                    const evv = c.items.reduce(
                      (n, i) => n + i.evidenceVerified,
                      0,
                    );
                    return (
                      <tr key={c.code} className="border-border border-t">
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {c.code}
                        </td>
                        <td className="px-2 py-2.5">{c.title}</td>
                        <td className="text-muted-foreground px-2 py-2.5">
                          {c.reference ?? "—"}
                        </td>
                        <td className="px-2 py-2.5">
                          <Badge variant={STATUS_VARIANT[c.statusLabel]}>
                            {c.statusLabel}
                          </Badge>
                        </td>
                        <td className="px-2 py-2.5 font-semibold">
                          {c.score === null ? "—" : `${c.score}%`}
                        </td>
                        <td className="text-muted-foreground px-4 py-2.5">
                          {ev === 0 ? "—" : `${ev} (${evv}✓)`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </section>
        ))}
      </div>
    </Section>
  );
}
