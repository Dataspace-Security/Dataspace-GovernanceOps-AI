import { randomUUID } from "node:crypto";
import { normalizeCustomerPhone } from "./customer-phone";
import { buildMandateId } from "./mandate-id";

const appId = process.env.CASHFREE_APP_ID;
const secretKey = process.env.CASHFREE_SECRET_KEY;

export type CashfreeSubscriptionStatus = {
  subscriptionId: string;
  cfSubscriptionId: string | null;
  status: string;
  sessionId: string | null;
  authorizationStatus: string | null;
  nextScheduleDate: string | null;
  /** The recurring amount Cashfree authorised for this mandate, in paise. */
  authorizationAmountPaise: number | null;
};

function baseUrl() {
  const explicit = process.env.CASHFREE_BASE_URL?.trim().replace(/\/+$/, "");
  if (explicit) return explicit.replace(/\/pg$/, "");
  const sandbox =
    appId?.startsWith("TEST") ||
    secretKey?.startsWith("cfsk_ma_test_") ||
    secretKey?.startsWith("cfsk_test_");
  return sandbox ? "https://sandbox.cashfree.com" : "https://api.cashfree.com";
}

function headers() {
  if (!appId || !secretKey) throw new Error("Cashfree is not configured");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "x-api-version":
      process.env.CASHFREE_SUBSCRIPTION_API_VERSION ?? "2025-01-01",
    "x-client-id": appId,
    "x-client-secret": secretKey,
  };
}

function subscriptionReturnUrl() {
  const explicit = process.env.CASHFREE_RETURN_URL?.trim();
  if (explicit) {
    if (!/^https:\/\//i.test(explicit)) {
      throw new Error(
        "CASHFREE_RETURN_URL must be an https:// URL (Cashfree rejects http return URLs).",
      );
    }
    return explicit.replace(/\/+$/, "");
  }

  const base = (
    process.env.CASHFREE_RETURN_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    ""
  ).replace(/\/+$/, "");

  const url = `${base || "http://localhost:3000"}/api/billing/cashfree-return`;
  if (!/^https:\/\//i.test(url)) {
    throw new Error(
      "Cashfree Autopay requires an HTTPS return URL. For local testing, start an HTTPS tunnel (ngrok/cloudflared) to port 3000 and set CASHFREE_RETURN_BASE_URL=https://your-tunnel-host (or NEXT_PUBLIC_APP_URL).",
    );
  }
  return url;
}

/** Cashfree needs a future first-charge timestamp for e-mandate / UPI autopay. */
function firstChargeTime(preferred?: Date | null) {
  const minDelayMs = 2 * 60 * 1000;
  const fallbackMs = 24 * 60 * 60 * 1000;
  const preferredMs = preferred ? preferred.getTime() : NaN;
  const earliest = Date.now() + minDelayMs;
  const when = Number.isFinite(preferredMs)
    ? Math.max(preferredMs, earliest)
    : Date.now() + fallbackMs;
  return new Date(when).toISOString();
}

/**
 * Cashfree plan_name rejects parentheses and most punctuation.
 * Keep letters, numbers, spaces, underscore, hyphen, and dot only (max 40).
 */
function sanitizePlanName(name: string, billingCycle: "monthly" | "annual") {
  const raw = `${name} ${billingCycle}`
    .replace(/[^a-zA-Z0-9 ._-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (raw || `Plan ${billingCycle}`).slice(0, 40);
}

export async function createCashfreeSubscription(input: {
  orgId: string;
  planKey: string;
  planName: string;
  billingCycle: "monthly" | "annual";
  /** Full recurring cycle amount in paise — never a one-off prorated figure. */
  amountPaise: number;
  customer: { name?: string; email?: string; phone?: string };
  /** When the first autopay debit should run (e.g. trial end). */
  firstChargeAt?: Date | null;
}) {
  const phone = normalizeCustomerPhone(input.customer.phone);
  if (!phone)
    throw new Error(
      "Customer phone is required for Cashfree subscription authorization",
    );

  const merchantId = buildMandateId({
    planKey: input.planKey,
    billingCycle: input.billingCycle,
    orgId: input.orgId,
  });
  const amount = Number((input.amountPaise / 100).toFixed(2));
  const intervalType = input.billingCycle === "annual" ? "YEAR" : "MONTH";
  // Cashfree posts the authorization result to the return URL. Terminate at a
  // server route that converts that form post into the billing page query
  // consumed by the client-side reconciliation flow.
  const returnUrl = subscriptionReturnUrl();
  const payload = {
    subscription_id: merchantId,
    customer_details: {
      customer_name: input.customer.name ?? "Customer",
      customer_email: input.customer.email ?? "",
      customer_phone: phone,
    },
    plan_details: {
      plan_name: sanitizePlanName(input.planName, input.billingCycle),
      // PERIODIC + unlimited cycles = Cashfree Autopay renewals.
      plan_type: "PERIODIC",
      plan_amount: amount,
      plan_max_amount: amount,
      plan_max_cycles: 0,
      plan_intervals: 1,
      plan_currency: "INR",
      plan_interval_type: intervalType,
      plan_note: `GovernanceOps ${input.planKey} ${input.billingCycle} autopay`,
    },
    authorization_details: {
      authorization_amount: Number(
        process.env.CASHFREE_AUTHORIZATION_AMOUNT ?? "1",
      ),
      authorization_amount_refund: true,
      // UPI Autopay, cards, and eNACH/pNACH for recurring debit mandates.
      payment_methods: ["upi", "card", "enach", "pnach"],
    },
    subscription_meta: {
      return_url: returnUrl,
      notification_channel: ["EMAIL", "SMS"],
      session_id_expiry: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    },
    subscription_expiry_time: new Date(
      Date.now() + 10 * 365 * 24 * 60 * 60 * 1000,
    ).toISOString(),
    subscription_first_charge_time: firstChargeTime(input.firstChargeAt),
    subscription_tags: {
      org_id: input.orgId,
      plan_key: input.planKey,
      billing_cycle: input.billingCycle,
      autopay: "true",
    },
  };

  const response = await fetch(`${baseUrl()}/pg/subscriptions`, {
    method: "POST",
    headers: { ...headers(), "x-idempotency-key": randomUUID() },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(
      `Cashfree subscription creation failed: ${response.status} ${await response.text()}`,
    );
  }
  const data = (await response.json()) as {
    subscription_id?: string;
    cf_subscription_id?: string | number;
    subscription_session_id?: string;
    subscription_status?: string;
  };
  if (!data.subscription_id || !data.subscription_session_id) {
    throw new Error("Cashfree did not return a subscription checkout session");
  }
  return {
    subscriptionId: data.subscription_id,
    cfSubscriptionId:
      data.cf_subscription_id == null ? null : String(data.cf_subscription_id),
    sessionId: data.subscription_session_id,
    status: data.subscription_status ?? "INITIALIZED",
  };
}

export async function fetchCashfreeSubscription(
  subscriptionId: string,
): Promise<CashfreeSubscriptionStatus> {
  const response = await fetch(
    `${baseUrl()}/pg/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      headers: headers(),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok)
    throw new Error(
      `Cashfree subscription fetch failed: ${response.status} ${await response.text()}`,
    );
  const data = (await response.json()) as Record<string, unknown>;
  const auth = (data.authorization_details ?? {}) as Record<string, unknown>;
  // API-13: capture the mandate's recurring amount so it can be stored on the
  // Subscription and validated against each debit.
  const rawAmount = auth.authorization_amount ?? data.plan_amount ?? null;
  const authorizationAmountPaise =
    rawAmount != null ? Math.round(Number(rawAmount) * 100) : null;
  return {
    subscriptionId: String(data.subscription_id ?? subscriptionId),
    cfSubscriptionId:
      data.cf_subscription_id == null ? null : String(data.cf_subscription_id),
    status: String(data.subscription_status ?? "UNKNOWN").toUpperCase(),
    sessionId:
      data.subscription_session_id == null
        ? null
        : String(data.subscription_session_id),
    authorizationStatus:
      auth.authorization_status == null
        ? null
        : String(auth.authorization_status).toUpperCase(),
    nextScheduleDate:
      data.next_schedule_date == null ? null : String(data.next_schedule_date),
    authorizationAmountPaise,
  };
}

export async function manageCashfreeSubscription(
  subscriptionId: string,
  action: "CANCEL" | "ACTIVATE",
) {
  const response = await fetch(
    `${baseUrl()}/pg/subscriptions/${encodeURIComponent(subscriptionId)}/manage`,
    {
      method: "POST",
      headers: { ...headers(), "x-idempotency-key": randomUUID() },
      body: JSON.stringify({
        subscription_id: subscriptionId,
        action,
        action_details: {},
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok)
    throw new Error(
      `Cashfree subscription ${action.toLowerCase()} failed: ${response.status} ${await response.text()}`,
    );
}
