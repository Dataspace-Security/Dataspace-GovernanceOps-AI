/**
 * Payment provider types and interfaces for multi-provider support.
 *
 * Providers: Razorpay (existing), Cashfree (new), PhonePe (new).
 */

export type PaymentProviderKey = "razorpay" | "cashfree" | "phonepe";

export interface PaymentProviderConfig {
  key: PaymentProviderKey;
  label: string;
  enabled: boolean;
}

export interface CreateOrderInput {
  amount: number; // smallest currency unit (paise / cents)
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
  customer?: {
    id?: string;
    name?: string;
    email?: string;
    phone?: string;
  };
}

export interface CreateOrderResult {
  orderId: string;
  amount: number;
  currency: string;
  providerKey: string;
  /** Provider-specific checkout data passed to the frontend */
  checkoutData: Record<string, unknown>;
}

export interface ProviderAdapter {
  /** Human-readable label (e.g. "Razorpay", "Cashfree", "PhonePe") */
  label: string;

  /** Create an order on the provider's API */
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;

  /** Verify a webhook signature from this provider */
  verifyWebhookSignature(rawBody: string, signature: string): boolean;

  /** URL of the checkout JS SDK to inject client-side (null if not needed) */
  checkoutScriptUrl: string | null;

  /** Build the checkout widget config from order data */
  buildCheckoutConfig(
    order: CreateOrderResult,
    options: {
      name: string;
      description: string;
      theme?: { color: string };
    },
  ): Record<string, unknown>;

  /** Name of the header carrying the provider signature on webhooks */
  webhookSignatureHeader: string;

  /** Short hint for go-live checklist */
  goLiveHint: string;
}

/** Active provider selector — reads from env, defaults to razorpay. */
export function getActiveProvider(): PaymentProviderKey {
  const raw = process.env.PAYMENT_PROVIDER?.toLowerCase()?.trim();
  if (raw === "cashfree" || raw === "phonepe" || raw === "razorpay") {
    return raw;
  }
  return "razorpay";
}

/** Which providers are enabled based on their env vars being set. */
export function getAvailableProviders(): PaymentProviderConfig[] {
  const providers: PaymentProviderConfig[] = [
    {
      key: "razorpay",
      label: "Razorpay",
      enabled: Boolean(
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
      ),
    },
    {
      key: "cashfree",
      label: "Cashfree",
      enabled: Boolean(
        process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY,
      ),
    },
    {
      key: "phonepe",
      label: "PhonePe",
      enabled: Boolean(
        process.env.PHONEPE_CLIENT_ID && process.env.PHONEPE_CLIENT_SECRET,
      ),
    },
  ];
  return providers;
}
