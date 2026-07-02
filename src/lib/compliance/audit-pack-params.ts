import type { AuditPackOptions } from "./audit-pack";

const FRAMEWORK_KEYS = ["dpdp", "sebi_cscrf", "iso_27001"] as const;

/** Parse a YYYY-MM-DD string into a Date, or null if invalid/absent. */
export function parseDateParam(v: string | null): Date | null {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Pure: derive audit-pack scoping options from a query string. Unknown
 * framework keys and malformed dates are ignored (fall back to unscoped). The
 * `to` bound is pushed to end-of-day so a same-day range is inclusive.
 */
export function parsePackParams(params: URLSearchParams): AuditPackOptions {
  const fwRaw = params.get("framework");
  const framework =
    fwRaw && (FRAMEWORK_KEYS as readonly string[]).includes(fwRaw)
      ? fwRaw
      : null;

  const from = parseDateParam(params.get("from"));
  const toDay = parseDateParam(params.get("to"));
  const to = toDay ? new Date(toDay.getTime() + 24 * 60 * 60 * 1000 - 1) : null;

  return { framework, from, to };
}
