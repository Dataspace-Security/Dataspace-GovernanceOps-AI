import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const admin = await requireRole("ADMIN");

  const [subCount, evtCount, recent] = await Promise.all([
    prisma.subscription.count(),
    prisma.paymentEvent.count(),
    prisma.paymentEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Revenue"
        title="Payments"
        subtitle={`${subCount} subscriptions, ${evtCount} payment events.`}
      />
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
              <th className="px-4 py-2 font-semibold">ID</th>
              <th className="px-4 py-2 font-semibold">Event</th>
              <th className="px-4 py-2 font-semibold">Amount</th>
              <th className="px-4 py-2 font-semibold">Created</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {recent.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="text-muted-foreground px-4 py-8 text-center"
                >
                  No payment events yet.
                </td>
              </tr>
            ) : (
              recent.map((evt) => (
                <tr key={evt.id} className="hover:bg-surface-muted">
                  <td className="px-4 py-2 font-mono text-xs">
                    {evt.payment_id ?? evt.id}
                  </td>
                  <td className="px-4 py-2">{evt.event}</td>
                  <td className="px-4 py-2 tabular-nums">{evt.amount}</td>
                  <td className="px-4 py-2 tabular-nums">
                    {evt.createdAt?.toISOString().slice(0, 19) ?? "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
