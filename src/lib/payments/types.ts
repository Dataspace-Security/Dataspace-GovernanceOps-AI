/**
 * Payment provider types and interfaces — Cashfree-only.
 */

export type PaymentProviderKey = "cashfree";

export interface PaymentProviderConfig {
  key: PaymentProviderKey;
  label: string;
  enabled: boolean;
}

export interface CreateOrderInput {
  amount: number;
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
  checkoutData: Record<string, unknown>;
}

export interface ProviderAdapter {
  label: string;
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  checkoutScriptUrl: string | null;
  buildCheckoutConfig(
    order: CreateOrderResult,
    options: {
      name: string;
      description: string;
      theme?: { color: string };
    },
  ): Record<string, unknown>;
  webhookSignatureHeader: string;
  goLiveHint: string;
}

/** Always returns cashfree — the sole supported provider. */
export function getActiveProvider(): PaymentProviderKey {
  return "cashfree";
}

/** Cashfree is enabled when its credentials are set. */
export function getAvailableProviders(): PaymentProviderConfig[] {
  return [
    {
      key: "cashfree",
      label: "Cashfree",
      enabled: Boolean(
        process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY,
      ),
    },
  ];
}
