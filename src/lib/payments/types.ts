/**
 * Payment provider types and configuration.
 */

export type PaymentProviderKey = "razorpay" | "cashfree" | "phonepe";

export type PaymentProviderConfig = {
  key: PaymentProviderKey;
  label: string;
  enabled: boolean;
};

export type CreateOrderInput = {
  amount: number; // in paise (Razorpay) / rupees (Cashfree)
  currency: string;
  receipt: string;
  notes: Record<string, string>;
  customer: {
    id: string;
    name: string;
    email: string;
  };
};

export type OrderResult = {
  orderId: string;
  amount: number;
  currency: string;
  checkoutData: Record<string, unknown>;
};

export type ProviderAdapter = {
  createOrder: (input: CreateOrderInput) => Promise<OrderResult>;
  verifyWebhookSignature: (rawBody: string, signature: string) => boolean;
};
