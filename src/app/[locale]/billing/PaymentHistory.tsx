"use client";

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { formatPrice } from "@/lib/utils";
import type { PaymentHistoryRow } from "@/lib/payments/payment-history";

/**
 * Every payment-related event for the organisation (authorisations, debits,
 * renewals, refunds) — the audit-style counterpart to the Invoices table.
 */
export function PaymentHistory() {
  const [rows, setRows] = useState<PaymentHistoryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/history", { credentials: "include" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok)
          throw new Error(data.error ?? "Could not load payment history");
        return (data.payments ?? []) as PaymentHistoryRow[];
      })
      .then((payments) => {
        if (!cancelled) setRows(payments);
      })
      .catch((e) => {
        if (!cancelled)
          setError(
            e instanceof Error ? e.message : "Could not load payment history",
          );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card>
      <div className="mb-4 flex items-center gap-2">
        <History className="text-muted-foreground h-5 w-5" aria-hidden />
        <h2 className="text-lg font-bold">Payment history</h2>
      </div>
      {error ? (
        <p className="text-danger text-sm">{error}</p>
      ) : rows === null ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">No payments yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-left text-xs uppercase">
              <tr>
                <th className="p-3 font-semibold">Date</th>
                <th className="p-3 font-semibold">Event</th>
                <th className="p-3 font-semibold">Plan</th>
                <th className="p-3 font-semibold">Period</th>
                <th className="p-3 font-semibold">Method</th>
                <th className="p-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-border border-t">
                  <td className="p-3 whitespace-nowrap">
                    {new Date(row.date).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    <Badge variant={eventVariant(row.event)}>
                      {eventLabel(row.event)}
                    </Badge>
                  </td>
                  <td className="p-3">
                    {row.planName}
                    {row.billingCycle ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {row.billingCycle}
                      </span>
                    ) : null}
                  </td>
                  <td className="text-muted-foreground p-3 whitespace-nowrap">
                    {row.periodStart && row.periodEnd
                      ? `${new Date(row.periodStart).toLocaleDateString()} – ${new Date(row.periodEnd).toLocaleDateString()}`
                      : "—"}
                  </td>
                  <td className="p-3 capitalize">
                    {row.method ?? row.provider}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatPrice(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function eventLabel(event: string): string {
  const e = event.toLowerCase();
  if (e.includes("refund") || e.includes("chargeback")) return "Refund";
  if (e.includes("payment_success") || e.includes("captured")) return "Payment";
  if (
    e.includes("webhook_activated") ||
    e.includes("authorized") ||
    e.includes("confirm")
  )
    return "Mandate authorised";
  if (e.includes("deferred")) return "Scheduled";
  if (e.includes("invoice")) return "Invoice";
  return event.replace(/^billing\./, "").replace(/[._]/g, " ");
}

function eventVariant(
  event: string,
): "success" | "warning" | "neutral" | "danger" {
  const e = event.toLowerCase();
  if (e.includes("refund") || e.includes("chargeback") || e.includes("failed"))
    return "danger";
  if (e.includes("payment_success") || e.includes("captured")) return "success";
  if (e.includes("deferred") || e.includes("pending")) return "warning";
  return "neutral";
}
