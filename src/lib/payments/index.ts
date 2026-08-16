/**
 * Payment provider registry — resolves the active provider and
 * returns the matching adapter.
 */

import type { PaymentProviderKey, ProviderAdapter } from "./types";
import { getActiveProvider, getAvailableProviders } from "./types";

// Re-export types and sync helpers for consumers
export type { PaymentProviderKey, PaymentProviderConfig } from "./types";
export { getActiveProvider, getAvailableProviders } from "./types";

let razorpayAdapter: ProviderAdapter | null = null;
let cashfreeAdapter: ProviderAdapter | null = null;
let phonepeAdapter: ProviderAdapter | null = null;

/** Lazily load and cache the Razorpay adapter. */
async function getRazorpayAdapter(): Promise<ProviderAdapter> {
  if (!razorpayAdapter) {
    const mod = await import("./razorpay");
    razorpayAdapter = mod.createRazorpayAdapter();
  }
  return razorpayAdapter;
}

/** Lazily load and cache the Cashfree adapter. */
async function getCashfreeAdapter(): Promise<ProviderAdapter> {
  if (!cashfreeAdapter) {
    const mod = await import("./cashfree");
    cashfreeAdapter = mod.createCashfreeAdapter();
  }
  return cashfreeAdapter;
}

/** Lazily load and cache the PhonePe adapter. */
async function getPhonePeAdapter(): Promise<ProviderAdapter> {
  if (!phonepeAdapter) {
    const mod = await import("./phonepe");
    phonepeAdapter = mod.createPhonePeAdapter();
  }
  return phonepeAdapter;
}

/**
 * Returns the adapter for the given provider key.
 * Loads the provider module on first access (lazy).
 */
export async function getProvider(
  key: PaymentProviderKey,
): Promise<ProviderAdapter> {
  switch (key) {
    case "cashfree":
      return getCashfreeAdapter();
    case "phonepe":
      return getPhonePeAdapter();
    case "razorpay":
    default:
      return getRazorpayAdapter();
  }
}

/**
 * Returns the adapter for the currently active provider.
 */
export async function getActiveProviderAdapter(): Promise<ProviderAdapter> {
  return getProvider(getActiveProvider());
}
