"use client";

import { resolveCheckoutMode } from "./cashfree-mode";

declare global {
  interface Window {
    Cashfree?: (opts: { mode: "sandbox" | "production" }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: "_self" | "_modal" | "_blank";
      }) => Promise<{ error?: unknown; redirect?: boolean }>;
      subscriptionsCheckout: (opts: {
        subsSessionId: string;
        redirectTarget?: "_self" | "_blank";
      }) => Promise<{ error?: unknown; redirect?: boolean }>;
    };
  }
}

function loadScript(id: string, src: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);

  const existing = document.getElementById(id) as HTMLScriptElement | null;

  if (existing) {
    if (window.Cashfree) return Promise.resolve(true);
    return new Promise((resolve) => {
      const onDone = (_evt: Event) => {
        existing.removeEventListener("load", onDone as EventListener);
        existing.removeEventListener("error", onDone as EventListener);
        resolve(existing.dataset.cfLoaded === "true");
      };
      existing.addEventListener("load", onDone, { once: true });
      existing.addEventListener("error", onDone, { once: true });
      // If load/error already fired before we attached listeners, resolve
      // from the current state rather than leaving the promise hanging.
      if (existing.dataset.cfLoaded === "true") resolve(true);
      else if (existing.dataset.cfLoaded === "false") resolve(false);
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.cfLoaded = "true";
      resolve(true);
    };
    script.onerror = () => {
      script.dataset.cfLoaded = "false";
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

const SDK_URLS = [
  "https://sdk.cashfree.com/js/v3/cashfree.js",
  "https://sdk.cashfree.com/js/v1/cashfree.js",
];

async function loadWithRetry(
  id: string,
  url: string,
  attempts = 2,
): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    try {
      const loaded = await loadScript(id, url);
      if (loaded) return true;
    } catch {
      // loadScript itself does not throw, but guard anyway
    }
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
  return false;
}

export async function triggerCashfreeCheckout(opts: {
  paymentSessionId?: string;
  redirectTarget?: "_self" | "_modal" | "_blank";
}): Promise<void> {
  if (!opts.paymentSessionId) {
    throw new Error("Missing Cashfree payment session");
  }

  const mode = resolveCheckoutMode();

  let sdkLoaded = false;
  for (const url of SDK_URLS) {
    sdkLoaded = await loadWithRetry("cashfree-js-sdk", url);
    if (sdkLoaded) break;
  }

  if (!sdkLoaded) {
    throw new Error(
      "Cashfree checkout script could not be downloaded — please check your network connection and try again.",
    );
  }

  if (!window.Cashfree) {
    throw new Error(
      "Cashfree SDK loaded from CDN but window.Cashfree is undefined. The SDK version may be incompatible.",
    );
  }

  const cf = window.Cashfree({ mode });
  await cf.checkout({
    paymentSessionId: opts.paymentSessionId,
    redirectTarget: opts.redirectTarget ?? "_self",
  });
}

export async function triggerCashfreeSubscriptionCheckout(opts: {
  subscriptionSessionId: string;
  redirectTarget?: "_self" | "_blank";
}): Promise<void> {
  const mode = resolveCheckoutMode();
  let sdkLoaded = false;
  for (const url of SDK_URLS) {
    sdkLoaded = await loadWithRetry("cashfree-js-sdk", url);
    if (sdkLoaded) break;
  }
  if (!sdkLoaded || !window.Cashfree) {
    throw new Error("Cashfree subscription checkout could not be loaded.");
  }
  const result = await window.Cashfree({ mode }).subscriptionsCheckout({
    subsSessionId: opts.subscriptionSessionId,
    redirectTarget: opts.redirectTarget ?? "_self",
  });
  if (result.error) {
    throw new Error("Cashfree subscription authorization failed to start.");
  }
}
