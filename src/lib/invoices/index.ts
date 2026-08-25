/**
 * Invoice module: number generation, storage path helpers, and PDF export.
 *
 * Exports:
 *   - generateInvoicePDF  – async PDF builder (from ./pdf)
 *   - InvoicePDFInput     – input shape (from ./pdf)
 *   - buildInvoiceNumber  – "INV-2026-00042" from a cuid
 *   - getInvoiceFilePath  – storage path "invoices/{orgId}/{invoiceId}.pdf"
 */

export { generateInvoicePDF, type InvoicePDFInput } from "./pdf";

// ── Number builder ────────────────────────────────────────────────────────────

/**
 * Build a human-friendly invoice number from a cuid.
 *
 * The year segment comes from the invoice creation date so numbering is
 * deterministic across year boundaries. The sequential number is derived
 * from the last 5 hex characters of the cuid (parsed as hex, zero-padded
 * to 5 digits).
 *
 * @param invoiceId - Prisma invoice cuid
 * @param createdAt - ISO date or Date when the invoice was created
 *
 * Example: cuid "cm9abc12345def" → last 5 = "12345" → "INV-2026-012345"
 */
export function buildInvoiceNumber(
  invoiceId: string,
  createdAt?: string | Date,
): string {
  const year = createdAt
    ? new Date(createdAt).getFullYear()
    : new Date().getFullYear();
  const last5 = invoiceId.slice(-5);
  // Take only the hex portion (cuid v1 has more hex at the end).
  const hex = last5.replace(/[^0-9a-f]/gi, "");
  const num = parseInt(hex, 16) || 0;
  return `INV-${year}-${lpad(num.toString(), 5)}`;
}

// ── Storage path ──────────────────────────────────────────────────────────────

/**
 * Return the storage path for an invoice PDF.
 *
 * S3 / filesystem key layout: invoices/{orgId}/{invoiceId}.pdf
 *
 * @param orgId    - Organisation cuid
 * @param invoiceId - Invoice cuid
 */
export function getInvoiceFilePath(orgId: string, invoiceId: string): string {
  return `invoices/${orgId}/${invoiceId}.pdf`;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

function lpad(s: string, len: number): string {
  return s.padStart(len, "0");
}
