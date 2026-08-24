/** Normalize to a 10-digit Indian mobile number for payment gateways. */
export function normalizeCustomerPhone(
  raw: string | null | undefined,
): string | null {
  if (!raw?.trim()) return null;

  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 10) return digits;

  return null;
}
