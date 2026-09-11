/**
 * Resolves Cashfree sandbox vs production for checkout SDK + API hosts.
 *
 * Priority:
 *  1. Explicit NEXT_PUBLIC_CASHFREE_MODE ("sandbox" | "production").
 *  2. Credential shape (TEST… / cfsk_*_test_ → sandbox, otherwise production).
 *  3. NODE_ENV === "development" → sandbox, otherwise production.
 */

export function isCashfreeTestCredentials(
  appId = process.env.CASHFREE_APP_ID ??
    process.env.NEXT_PUBLIC_CASHFREE_APP_ID ??
    "",
  secretKey = process.env.CASHFREE_SECRET_KEY ?? "",
): boolean {
  return (
    appId.startsWith("TEST") ||
    secretKey.startsWith("cfsk_ma_test_") ||
    secretKey.startsWith("cfsk_test_")
  );
}

export function resolveCashfreeApiBaseUrl(): string {
  const explicit = process.env.CASHFREE_BASE_URL?.trim().replace(/\/+$/, "");
  if (explicit) {
    return explicit.endsWith("/pg") ? explicit.slice(0, -3) : explicit;
  }
  return isCashfreeTestCredentials()
    ? "https://sandbox.cashfree.com"
    : "https://api.cashfree.com";
}

export function resolveCheckoutMode(): "sandbox" | "production" {
  const explicit = process.env.NEXT_PUBLIC_CASHFREE_MODE as
    | "sandbox"
    | "production"
    | undefined;

  if (explicit === "sandbox" || explicit === "production") {
    return explicit;
  }

  const appId =
    process.env.CASHFREE_APP_ID ?? process.env.NEXT_PUBLIC_CASHFREE_APP_ID ?? "";
  const secretKey = process.env.CASHFREE_SECRET_KEY ?? "";
  if (appId || secretKey) {
    return isCashfreeTestCredentials(appId, secretKey)
      ? "sandbox"
      : "production";
  }

  return process.env.NODE_ENV === "development" ? "sandbox" : "production";
}
