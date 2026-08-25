/**
 * Resolves the Cashfree checkout mode.
 *
 * Priority:
 *  1. Explicit NEXT_PUBLIC_CASHFREE_MODE env var ("sandbox" | "production").
 *  2. NODE_ENV === "development" → "sandbox", otherwise "production".
 */

export function resolveCheckoutMode(): "sandbox" | "production" {
  const explicit = process.env.NEXT_PUBLIC_CASHFREE_MODE as
    | "sandbox"
    | "production"
    | undefined;

  if (explicit === "sandbox" || explicit === "production") {
    return explicit;
  }

  return process.env.NODE_ENV === "development" ? "sandbox" : "production";
}
