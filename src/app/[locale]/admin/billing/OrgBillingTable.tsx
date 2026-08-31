import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";

export type OrgBillingRow = {
  orgId: string;
  orgName: string;
  planKey: string;
  planName: string;
  status: string;
  billingCycle: string | null;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  compExpiresAt: string | null;
  seatLimit: number;
  seatsUsed: number;
  totalPaidPaise: number;
  lastPaymentAt: string | null;
  createdAt: string;
  expired: boolean;
};

export type BillingSummary = {
  orgCount: number;
  totalSubs: number;
  activeSubs: number;
  trialSubs: number;
  freeSubs: number;
  totalRevenuePaise: number;
};

export function OrgBillingTable({ orgs }: { orgs: OrgBillingRow[] }) {
  return (
    <div className="border-border mt-4 overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-surface text-text-tertiary text-left text-xs">
          <tr>
            <th className="px-3 py-2 font-medium">Org</th>
            <th className="px-3 py-2 font-medium">Plan</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Revenue</th>
            <th className="px-3 py-2 font-medium">Seats</th>
            <th className="px-3 py-2 font-medium">Last payment</th>
            <th className="px-3 py-2 font-medium">Expires</th>
          </tr>
        </thead>
        <tbody>
          {orgs.length === 0 && (
            <tr>
              <td
                colSpan={7}
                className="text-muted-foreground px-3 py-6 text-center"
              >
                No paid subscriptions found.
              </td>
            </tr>
          )}
          {orgs.map((o) => (
            <tr key={o.orgId} className="border-border border-t">
              <td className="px-3 py-2.5">
                <span className="font-medium">{o.orgName}</span>
                <span className="text-text-tertiary ml-2 text-xs">
                  {o.orgId.slice(0, 8)}
                </span>
                {o.expired && (
                  <span className="text-danger ml-2 text-xs">expired</span>
                )}
              </td>
              <td className="px-3 py-2.5">
                {o.planName}
                {o.billingCycle && (
                  <span className="text-text-tertiary ml-1 text-xs">
                    ({o.billingCycle})
                  </span>
                )}
              </td>
              <td className="px-3 py-2.5">
                <StatusBadge status={o.status} />
              </td>
              <td className="px-3 py-2.5 tabular-nums">
                {formatPrice(o.totalPaidPaise)}
              </td>
              <td className="px-3 py-2.5 tabular-nums">
                {o.seatsUsed}/{o.seatLimit}
              </td>
              <td className="text-text-tertiary px-3 py-2.5 text-xs tabular-nums">
                {o.lastPaymentAt
                  ? new Date(o.lastPaymentAt).toLocaleDateString()
                  : "—"}
              </td>
              <td className="text-text-tertiary px-3 py-2.5 text-xs">
                {o.currentPeriodEnd
                  ? new Date(o.currentPeriodEnd).toLocaleDateString()
                  : o.trialEndsAt
                    ? `Trial: ${new Date(o.trialEndsAt).toLocaleDateString()}`
                    : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone: Record<string, "ok" | "risk" | "bad" | "idle"> = {
    active: "ok",
    trialing: "risk",
    canceled: "idle",
    past_due: "bad",
    unpaid: "bad",
    free: "idle",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
        tone[status] === "ok"
          ? "bg-success/15 text-success"
          : tone[status] === "risk"
            ? "bg-warning/15 text-warning"
            : tone[status] === "bad"
              ? "bg-danger/15 text-danger"
              : "bg-surface-muted text-text-tertiary"
      }`}
    >
      {status}
    </span>
  );
}
