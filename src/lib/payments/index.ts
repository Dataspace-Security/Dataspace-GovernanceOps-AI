/**
 * Payment provider registry — detects configured providers from env vars
 * and returns the matching adapter.
 */

import type { PaymentProviderConfig, PaymentProviderKey, ProviderAdapter } from "./types";
import { getRazorpayAdapter } from "./razorpay";
import { getCashfreeAdapter } from "./cashfree";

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
  ];
  return providers;
}

export function getActiveProvider(): PaymentProviderKey {
  const available = getAvailableProviders().filter((p) => p.enabled);
  if (available.length === 0) return "razorpay";
  return available[0].key;
}

export function getProvider(key: PaymentProviderKey): ProviderAdapter | null {
  switch (key) {
    case "razorpay":
      return getRazorpayAdapter();
    case "cashfree":
      return getCashfreeAdapter();
    default:
      return null;
  }
}
