"use client";

declare global {
  interface Window {
    Cashfree?: (opts: { mode: "sandbox" | "production" }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: "_self" | "_modal" | "_blank";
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
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
    });
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function triggerCashfreeCheckout(opts: {
  paymentSessionId?: string;
  linkUrl?: string;
  redirectTarget?: "_self" | "_modal" | "_blank";
}): Promise<void> {
  if (opts.paymentSessionId) {
    const isDev =
      process.env.NODE_ENV === "development" ||
      (typeof window !== "undefined" &&
        (window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1"));

    const isTestKey =
      process.env.NEXT_PUBLIC_CASHFREE_APP_ID?.startsWith("TEST");

    const mode = isTestKey || isDev ? "sandbox" : "production";

    const loaded = await loadScript(
      "cashfree-js-sdk",
      "https://sdk.cashfree.com/js/v3/cashfree.js",
    );

    if (loaded && window.Cashfree) {
      const cf = window.Cashfree({ mode });
      cf.checkout({
        paymentSessionId: opts.paymentSessionId,
        redirectTarget: opts.redirectTarget ?? "_self",
      });
      return;
    }
  }

  // Fallback to direct redirect if linkUrl is present
  if (opts.linkUrl) {
    window.location.href = opts.linkUrl;
  }
}
