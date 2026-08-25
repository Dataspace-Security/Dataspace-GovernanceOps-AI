import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type PaymentEventNotes = {
  orgId?: string;
  provider?: string;
  method?: string;
  planKey?: string;
  billingCycle?: string;
  periodStart?: string;
  periodEnd?: string;
};

export type PaymentHistoryRow = {
  id: string;
  date: string;
  event: string;
  amount: number;
  provider: string;
  method: string | null;
  planKey: string | null;
  planName: string;
  billingCycle: string | null;
  periodStart: string | null;
  periodEnd: string | null;
};

function parseNotes(notes: unknown): PaymentEventNotes {
  if (!notes || typeof notes !== "object") return {};
  return notes as PaymentEventNotes;
}

/** Load payment events for an org. */
export async function getOrgPaymentHistory(
  orgId: string,
): Promise<PaymentHistoryRow[]> {
  const events = await prisma.paymentEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  return events
    .filter((event) => parseNotes(event.notes).orgId === orgId)
    .map((event) => {
      const meta = parseNotes(event.notes);
      return {
        id: event.id,
        date: event.createdAt.toISOString().slice(0, 10),
        event: event.event,
        amount: event.amount,
        provider: meta.provider ?? "unknown",
        method: meta.method ?? null,
        planKey: meta.planKey ?? null,
        planName: meta.planKey ?? "—",
        billingCycle: meta.billingCycle ?? null,
        periodStart: meta.periodStart?.slice(0, 10) ?? null,
        periodEnd: meta.periodEnd?.slice(0, 10) ?? null,
      };
    });
}

/** Build notes payload compatible with the current PaymentEvent table. */
export function buildPaymentEventNotes(
  input: PaymentEventNotes & Record<string, unknown>,
): Prisma.InputJsonValue {
  return input as Prisma.InputJsonValue;
}
