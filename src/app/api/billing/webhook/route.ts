import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { statusFromEvent } from "@/lib/billing-status";
import { writeAudit } from "@/lib/audit";

/** Razorpay subscription webhook — signature-verified, idempotent. */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    event?: string;
    payload?: { subscription?: { entity?: { id?: string } } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const status = statusFromEvent(event.event);
  const rzpId = event.payload?.subscription?.entity?.id;
  if (!status || !rzpId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const sub = await prisma.subscription.findUnique({
    where: { razorpaySubscriptionId: rzpId },
    select: { id: true, status: true, orgId: true },
  });
  if (!sub) return NextResponse.json({ ok: true, unknown: true });

  // Idempotent: only write when the status actually changes.
  if (sub.status !== status) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: status as never },
    });
    await writeAudit(null, "billing.webhook", sub.orgId, {
      event: event.event,
      status,
    });
  }
  return NextResponse.json({ ok: true });
}
