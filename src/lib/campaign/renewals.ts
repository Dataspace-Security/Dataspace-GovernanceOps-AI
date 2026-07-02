/**
 * Franchise Renewal Calendar (EN-9). Collects upcoming + overdue recurring
 * obligations — DPA renewals (VendorDpa.expiryDate) and attestation renewals
 * (FranchiseAttestation.dueAt) — within a horizon, sorted by due date. Pure.
 */

export type RenewalKind = "DPA renewal" | "Attestation renewal";

export type RenewalItem = {
  kind: RenewalKind;
  label: string; // franchise / vendor name
  dueAt: string; // YYYY-MM-DD
  overdue: boolean;
  daysUntil: number; // negative when overdue
};

const DAY = 24 * 60 * 60 * 1000;

export type RenewalSource = { label: string; date: Date | null };

export function collectRenewals(
  dpas: RenewalSource[],
  attestations: RenewalSource[],
  now: Date,
  horizonDays = 90,
): RenewalItem[] {
  const horizon = now.getTime() + horizonDays * DAY;
  const out: RenewalItem[] = [];

  const add = (kind: RenewalKind, src: RenewalSource[]) => {
    for (const s of src) {
      if (!s.date) continue;
      const t = s.date.getTime();
      // Include anything overdue or due within the horizon.
      if (t > horizon) continue;
      out.push({
        kind,
        label: s.label,
        dueAt: s.date.toISOString().slice(0, 10),
        overdue: t < now.getTime(),
        daysUntil: Math.ceil((t - now.getTime()) / DAY),
      });
    }
  };

  add("DPA renewal", dpas);
  add("Attestation renewal", attestations);

  return out.sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  );
}
