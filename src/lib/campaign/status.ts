/**
 * Campaign recipient status logic (EN-5). Pure + deterministic for tests.
 * A recipient is overdue when it has not yet submitted and the campaign due
 * date has passed; the rollup powers the status board counts.
 */

export type RecipientStatus = "sent" | "opened" | "submitted" | "overdue";

export const RECIPIENT_STATUSES: RecipientStatus[] = [
  "sent",
  "opened",
  "submitted",
  "overdue",
];

export function isOverdue(
  recipient: { status: RecipientStatus; submittedAt: Date | null },
  dueAt: Date | null,
  now: Date,
): boolean {
  if (recipient.status === "submitted" || recipient.submittedAt) return false;
  if (!dueAt) return false;
  return dueAt.getTime() < now.getTime();
}

export function recipientRollup(
  rows: { status: RecipientStatus }[],
): Record<RecipientStatus, number> {
  const out: Record<RecipientStatus, number> = {
    sent: 0,
    opened: 0,
    submitted: 0,
    overdue: 0,
  };
  for (const r of rows) out[r.status] = (out[r.status] ?? 0) + 1;
  return out;
}

/** Share of recipients that have responded (submitted ÷ total). */
export function responseRate(rows: { status: RecipientStatus }[]): number {
  if (rows.length === 0) return 0;
  const submitted = rows.filter((r) => r.status === "submitted").length;
  return Math.round((100 * submitted) / rows.length);
}
