import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { buildInvoiceNumber } from "@/lib/invoices";
import { Section } from "@/components/ui";
import { Badge, Card } from "@/components/ui";
import { formatPrice } from "@/lib/utils";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";

type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  status: string;
  amountPaise: number;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string | null;
  createdAt: string;
  planName: string;
};

const statusVariantMap: Record<
  string,
  "success" | "default" | "neutral" | "danger"
> = {
  paid: "success",
  issued: "default",
  draft: "neutral",
  void: "danger",
};

function fmtDate(d: Date | null): string | null {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

export default async function InvoicesPage() {
  const user = await requireRole("ADMIN");
  const orgId = user.orgId;

  const invoices: InvoiceRow[] = orgId
    ? (
        await prisma.invoice.findMany({
          where: { orgId },
          orderBy: { createdAt: "desc" },
          include: {
            subscription: { include: { plan: true } },
          },
        })
      ).map((inv) => ({
        id: inv.id,
        invoiceNumber: buildInvoiceNumber(inv.id),
        status: inv.status,
        amountPaise: inv.amountPaise,
        periodStart: fmtDate(inv.periodStart),
        periodEnd: fmtDate(inv.periodEnd),
        paidAt: fmtDate(inv.paidAt),
        createdAt: fmtDate(inv.createdAt) ?? "",
        planName: inv.subscription?.plan?.name ?? inv.planKey ?? "—",
      }))
    : [];

  return (
    <Section>
      <div className="mb-6 flex items-center gap-2">
        <Download className="text-muted-foreground h-5 w-5" />
        <h1 className="text-2xl font-bold">Invoices</h1>
      </div>

      {invoices.length === 0 ? (
        <Card>
          <p className="text-muted-foreground text-sm">No invoices yet.</p>
        </Card>
      ) : (
        <Card>
          <div className="border-border rounded-card overflow-x-auto border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-border border-b">
                  <th className="p-3 text-left font-semibold">Invoice #</th>
                  <th className="p-3 text-left font-semibold">Date</th>
                  <th className="p-3 text-left font-semibold">Plan</th>
                  <th className="p-3 text-left font-semibold">Period</th>
                  <th className="p-3 text-left font-semibold">Status</th>
                  <th className="p-3 text-right font-semibold">Amount</th>
                  <th className="p-3 text-center font-semibold">Download</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="border-border border-b last:border-0"
                  >
                    <td className="p-3 font-mono text-xs">
                      {inv.invoiceNumber}
                    </td>
                    <td className="p-3 whitespace-nowrap">{inv.createdAt}</td>
                    <td className="p-3 font-medium">{inv.planName}</td>
                    <td className="p-3 text-xs whitespace-nowrap">
                      {inv.periodStart && inv.periodEnd
                        ? `${inv.periodStart} → ${inv.periodEnd}`
                        : "—"}
                    </td>
                    <td className="p-3 capitalize">
                      <Badge
                        variant={statusVariantMap[inv.status] ?? "neutral"}
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="p-3 text-right font-mono">
                      {formatPrice(inv.amountPaise)}
                    </td>
                    <td className="p-3 text-center">
                      <a
                        href={`/api/billing/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Download PDF"
                        className="border-border hover:bg-surface-muted text-foreground inline-flex h-9 w-9 items-center justify-center rounded-md border bg-transparent transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Section>
  );
}
