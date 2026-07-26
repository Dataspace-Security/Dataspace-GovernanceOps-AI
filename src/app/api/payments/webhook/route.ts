import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature, getRazorpay } from "@/lib/razorpay";
import { activateSubscription } from "@/lib/billing";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";

/**
 * Razorpay payment webhook for one-time orders and framework purchases.
 *
 * Handles: payment.captured, payment.failed, order.paid.
 *
 * Order receipts encode the kind of purchase:
 *   sub_<planKey>_<cycle>_<ts>   → subscription activation
 *   fwk_<frameworkKey>_<mode>_<ts> → framework entitlement
 *
 * Idempotent: same payment id firing twice = one write.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          notes?: Record<string, string>;
        };
      };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Look up the order via Razorpay to recover the receipt + notes.
  const rzp = getRazorpay();
  if (!rzp) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  let order: { receipt: string; notes: Record<string, string> };
  try {
    const fetched = await rzp.orders.fetch(payment.order_id);
    order = {
      receipt: fetched.receipt ?? "",
      notes: (fetched.notes ?? {}) as Record<string, string>,
    };
  } catch {
    return NextResponse.json({ ok: true, unknown: true });
  }

  // Idempotency: skip if we've already recorded this payment.
  const seen = await prisma.paymentEvent.findUnique({
    where: { payment_id: payment.id! },
  });
  if (seen) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const kind = order.receipt.split("_")[0];

  if (event.event === "payment.captured" || event.event === "order.paid") {
    if (kind === "sub") {
      // sub_<planKey>_<cycle>_<ts>
      const [, planKey, cycle] = order.receipt.split("_");
      const orgId = order.notes.orgId;
      if (!orgId || !planKey || !cycle) {
        return NextResponse.json({ ok: true, missing: true });
      }
      await activateSubscription(
        orgId,
        planKey as Parameters<typeof activateSubscription>[1],
        cycle as "monthly" | "annual",
      );
      const plan = await prisma.plan.findUnique({
        where: { key: planKey as never },
      });
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
      });
      await writeAudit(null, "billing.payment.captured", orgId, {
        planKey,
        cycle,
        paymentId: payment.id,
        orderId: payment.order_id,
        amountPaise: payment.amount,
      });
      if (plan && org?.billingEmail) {
        const amountInr = (payment.amount ?? 0) / 100;
        const { subject, html } = paymentReceiptEmail(
          plan.name,
          amountInr,
          payment.order_id ?? "",
          cycle,
        );
        await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
          console.error("[payments/webhook] receipt email failed", e),
        );
      }
    } else if (kind === "fwk") {
      // fwk_<frameworkKey>_<mode>_<ts>
      const [, frameworkKey, mode] = order.receipt.split("_");
      const orgId = order.notes.orgId;
      if (!orgId || !frameworkKey || !mode) {
        return NextResponse.json({ ok: true, missing: true });
      }
      const now = Date.now();
      const DAY_MS = 24 * 60 * 60 * 1000;
      const expiresAt =
        mode === "trial"
          ? new Date(now + 14 * DAY_MS)
          : new Date(now + 365 * DAY_MS);
      await grantFrameworkEntitlement(
        orgId,
        frameworkKey,
        mode === "trial" ? "trial" : "purchase",
        expiresAt,
        mode === "trial" ? "trialing" : "active",
      );
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
      });
      await writeAudit(
        null,
        "framework.payment.captured",
        `${orgId}:${frameworkKey}`,
        {
          mode,
          paymentId: payment.id,
          orderId: payment.order_id,
          amountPaise: payment.amount,
        },
      );
      if (org?.billingEmail) {
        const amountInr = (payment.amount ?? 0) / 100;
        const { subject, html } = paymentReceiptEmailFramework(
          frameworkKey,
          amountInr,
          payment.order_id ?? "",
        );
        await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
          console.error("[payments/webhook] framework receipt failed", e),
        );
      }
    }
  }

  // Record the event for idempotency.
  await prisma.paymentEvent.create({
    data: {
      order_id: payment.order_id!,
      payment_id: payment.id!,
      event: event.event ?? "unknown",
      amount: payment.amount ?? 0,
      notes: order.notes as never,
    },
  });

  return NextResponse.json({ ok: true });
}
