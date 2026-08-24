/**
 * Payment provider registry — resolves the active provider and
 * returns the matching adapter.
 */

import type { PaymentProviderKey, ProviderAdapter } from "./types";
import { getActiveProvider, getAvailableProviders } from "./types";

// Re-export types and sync helpers for consumers
export type { PaymentProviderKey, PaymentProviderConfig } from "./types";
export { getActiveProvider, getAvailableProviders } from "./types";

let cashfreeAdapter: ProviderAdapter | null = null;

/** Lazily load and cache the Cashfree adapter. */
async function getCashfreeAdapter(): Promise<ProviderAdapter> {
  if (!cashfreeAdapter) {
    const mod = await import("./cashfree");
    cashfreeAdapter = mod.createCashfreeAdapter();
  }
  return cashfreeAdapter;
}

/**
 * Returns the adapter for the given provider key.
 * Only Cashfree is supported.
 */
export async function getProvider(
  key: PaymentProviderKey,
): Promise<ProviderAdapter> {
  return getCashfreeAdapter();
}

/**
 * Returns the adapter for the currently active provider.
 */
export async function getActiveProviderAdapter(): Promise<ProviderAdapter> {
  return getProvider(getActiveProvider());
}
