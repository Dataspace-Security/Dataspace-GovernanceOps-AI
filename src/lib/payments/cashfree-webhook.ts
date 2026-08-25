import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activateSubscription } from "@/lib/billing";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";

type CashfreeWebhookPayment = {
  cf_payment_id?: string | number;
  payment_status?: string;
  payment_amount?: number;
  payment_method?: string;
};

type CashfreeWebhookOrder = {
  order_id?: string;
  order_note?: string;
  order_amount?: number;
  cf_order_id?: string | number;
};

type CashfreeWebhookEvent = {
  type?: string;
  data?: {
    order?: CashfreeWebhookOrder;
    payment?: CashfreeWebhookPayment;
  };
};

type ParsedReceipt =
  | {
      kind: "subscription";
      orgId: string;
      planKey: string;
      billingCycle: "monthly" | "annual";
    }
  | {
      kind: "framework";
      orgId: string;
      frameworkKey: string;
      mode: "trial" | "buy";
    };

const SUCCESS_EVENT_TYPES = new Set([
  "PAYMENT_SUCCESS_WEBHOOK",
  "payment.captured",
  "order.paid",
]);

const SIGNATURE_HEADERS = [
  {
    signature: "x-webhook-signature",
    timestamp: "x-webhook-timestamp",
    format: "official" as const,
  },
  {
    signature: "x-cashfree-signature",
    timestamp: "x-cashfree-timestamp",
    format: "official" as const,
  },
  {
    signature: "x-cashfree-signature",
    timestamp: "x-cashfree-timestamp",
    format: "legacy-hex" as const,
  },
];

export async function handleCashfreeWebhook(req: Request): Promise<Response> {
  const raw = await req.text();

  if (!verifyCashfreeWebhook(req.headers, raw)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: CashfreeWebhookEvent;
  try {
    event = JSON.parse(raw) as CashfreeWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  if (!isSuccessEvent(event)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const order = event.data?.order;
  const payment = event.data?.payment;
  const receipt = order?.order_note ?? order?.order_id ?? "";
  const parsed = parseReceipt(receipt);

  if (!order?.order_id || !payment?.cf_payment_id || !parsed) {
    return NextResponse.json({ ok: true, missing: true });
  }

  const paymentId = String(payment.cf_payment_id);
  const paymentAmountPaise = Math.round(
    Number(payment.payment_amount ?? order.order_amount ?? 0),
  );
  const paymentAmountInr = paymentAmountPaise / 100;

  const existing = await prisma.paymentEvent.findUnique({
    where: { payment_id: paymentId },
  });
  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  if (parsed.kind === "subscription") {
    await activateSubscription(
      parsed.orgId,
      parsed.planKey as "starter" | "professional" | "enterprise",
      parsed.billingCycle,
      "cashfree",
    );

    const plan = await prisma.plan.findUnique({
      where: { key: parsed.planKey as never },
    });
    const org = await prisma.organization.findUnique({
      where: { id: parsed.orgId },
    });

    await writeAudit(null, "billing.payment.captured", parsed.orgId, {
      planKey: parsed.planKey,
      cycle: parsed.billingCycle,
      provider: "cashfree",
      cfOrderId: order.cf_order_id,
      cfPaymentId: payment.cf_payment_id,
    });

    if (plan && org?.billingEmail) {
      const { subject, html } = paymentReceiptEmail(
        plan.name,
        paymentAmountInr,
        order.order_id,
        parsed.billingCycle,
      );
      await sendEmail({ to: org.billingEmail, subject, html }).catch((error) =>
        console.error("[payments/webhook] receipt email failed", error),
      );
    }

    await prisma.paymentEvent.create({
      data: {
        order_id: order.order_id,
        payment_id: paymentId,
        event: event.type ?? "unknown",
        amount: paymentAmountPaise,
        notes: buildPaymentEventNotes({
          orgId: parsed.orgId,
          provider: "cashfree",
          planKey: parsed.planKey,
          billingCycle: parsed.billingCycle,
          periodStart: new Date().toISOString(),
          periodEnd: getPeriodEnd(parsed.billingCycle).toISOString(),
          method: payment.payment_method ?? undefined,
        }) as never,
      },
    });

    return NextResponse.json({ ok: true });
  }

  const framework = FRAMEWORK_PRODUCTS.find(
    (item) => item.key === parsed.frameworkKey,
  );
  const entitlementMode = parsed.mode === "trial" ? "trial" : "purchase";
  const entitlementStatus = parsed.mode === "trial" ? "trialing" : "active";
  const entitlementExpiresAt = getFrameworkExpiry(parsed.mode);

  await grantFrameworkEntitlement(
    parsed.orgId,
    parsed.frameworkKey,
    entitlementMode,
    entitlementExpiresAt,
    entitlementStatus,
  );

  await writeAudit(
    null,
    "framework.payment.captured",
    `${parsed.orgId}:${parsed.frameworkKey}`,
    {
      mode: parsed.mode,
      provider: "cashfree",
      cfOrderId: order.cf_order_id,
      cfPaymentId: payment.cf_payment_id,
    },
  );

  if (framework && framework.priceInr > 0) {
    const org = await prisma.organization.findUnique({
      where: { id: parsed.orgId },
    });
    if (org?.billingEmail) {
      const { subject, html } = paymentReceiptEmailFramework(
        framework.name,
        paymentAmountInr,
        order.order_id,
      );
      await sendEmail({ to: org.billingEmail, subject, html }).catch((error) =>
        console.error(
          "[payments/webhook] framework receipt email failed",
          error,
        ),
      );
    }
  }

  await prisma.paymentEvent.create({
    data: {
      order_id: order.order_id,
      payment_id: paymentId,
      event: event.type ?? "unknown",
      amount: paymentAmountPaise,
      notes: buildPaymentEventNotes({
        orgId: parsed.orgId,
        provider: "cashfree",
        frameworkKey: parsed.frameworkKey,
        method: payment.payment_method ?? undefined,
      }) as never,
    },
  });

  return NextResponse.json({ ok: true });
}

function verifyCashfreeWebhook(headers: Headers, rawBody: string): boolean {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret) return false;

  for (const candidate of SIGNATURE_HEADERS) {
    const signature = headers.get(candidate.signature);
    const timestamp = headers.get(candidate.timestamp);
    if (!signature || !timestamp) continue;

    if (
      candidate.format === "official" &&
      matchesSignature(signature, signWebhook(secret, timestamp, rawBody))
    ) {
      return true;
    }

    if (
      candidate.format === "legacy-hex" &&
      matchesSignature(signature, signLegacyWebhook(secret, timestamp, rawBody))
    ) {
      return true;
    }
  }

  return false;
}

function signWebhook(
  secret: string,
  timestamp: string,
  rawBody: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("base64");
}

function signLegacyWebhook(
  secret: string,
  timestamp: string,
  rawBody: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`)
    .digest("hex");
}

function matchesSignature(expected: string, actual: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function isSuccessEvent(event: CashfreeWebhookEvent): boolean {
  if (event.type && SUCCESS_EVENT_TYPES.has(event.type)) return true;
  const paymentStatus = event.data?.payment?.payment_status?.toUpperCase();
  return paymentStatus === "SUCCESS" || paymentStatus === "SUCCESSFUL";
}

function parseReceipt(receipt: string): ParsedReceipt | null {
  const parts = receipt.split("_");
  if (parts.length < 5) return null;

  if (parts[0] === "sub") {
    const [, planKey, cycle, , orgId] = parts;
    if (
      !orgId ||
      !planKey ||
      !cycle ||
      (cycle !== "monthly" && cycle !== "annual")
    ) {
      return null;
    }
    return {
      kind: "subscription",
      orgId,
      planKey,
      billingCycle: cycle,
    };
  }

  if (parts[0] === "fwk") {
    const [, frameworkKey, mode, , orgId] = parts;
    if (!orgId || !frameworkKey || (mode !== "trial" && mode !== "buy")) {
      return null;
    }
    return {
      kind: "framework",
      orgId,
      frameworkKey,
      mode,
    };
  }

  return null;
}

function getPeriodEnd(cycle: "monthly" | "annual"): Date {
  const end = new Date();
  if (cycle === "annual") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

function getFrameworkExpiry(mode: "trial" | "buy"): Date {
  const days = mode === "trial" ? 14 : 365;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
