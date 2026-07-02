/**
 * Breach-notification artifacts (DPDP §8(6); BRN). Pure + testable: render the
 * statutory Board intimation and the affected-principal notice from an incident,
 * and roll a set of notices up into a per-kind status. No DB, no AI here — the
 * templated output is the deterministic baseline (works with or without an AI
 * key); the AI route only *enhances* this text.
 */

export type BreachNoticeKind = "board" | "principal";
export type BreachNoticeStatus = "draft" | "approved" | "dispatched";

export type BreachIncidentLike = {
  title: string;
  type: string;
  severity: string;
  dataCategories: string[];
  affectedCount: number | null;
  description: string | null;
  discoveredAt: Date;
};

const day = (d: Date) => d.toISOString().slice(0, 10);
const human = (s: string) => s.replace(/_/g, " ");

/** Render the statutory notice text for a breach, by recipient kind. */
export function renderBreachNotice(
  inc: BreachIncidentLike,
  kind: BreachNoticeKind,
): { subject: string; body: string } {
  const cats = inc.dataCategories.length
    ? inc.dataCategories.join(", ")
    : "personal data";
  const affected =
    inc.affectedCount != null
      ? `approximately ${inc.affectedCount}`
      : "a number of";
  const nature = `${human(inc.type)} (${inc.severity} severity)`;

  if (kind === "board") {
    return {
      subject: `Personal data breach intimation — ${inc.title}`,
      body: [
        `To: The Data Protection Board of India`,
        ``,
        `Intimation of a personal data breach under Section 8(6) of the Digital Personal Data Protection Act, 2023.`,
        ``,
        `1. Nature of the breach: ${nature}.`,
        `2. Description: ${inc.description || "Under assessment."}`,
        `3. Categories of personal data affected: ${cats}.`,
        `4. Approximate number of data principals affected: ${affected}.`,
        `5. Date/time the breach became known: ${day(inc.discoveredAt)}.`,
        `6. Likely consequences: assessed and being mitigated; further details to follow within the prescribed timeline.`,
        `7. Remedial measures taken/proposed: containment, root-cause analysis, and safeguards to prevent recurrence.`,
        `8. Contact: the organisation's Data Protection Officer / point of contact.`,
      ].join("\n"),
    };
  }
  return {
    subject: `Important notice about your personal data — ${inc.title}`,
    body: [
      `Dear data principal,`,
      ``,
      `We are writing to inform you of a personal data breach that may affect you, in line with Section 8(6) of the Digital Personal Data Protection Act, 2023.`,
      ``,
      `What happened: a ${nature} was identified on ${day(inc.discoveredAt)}.`,
      `What data was involved: ${cats}.`,
      `What we are doing: we have contained the issue, are investigating the cause, and have strengthened our safeguards.`,
      `What you can do: stay alert to suspicious activity; if you notice anything unusual, contact us.`,
      ``,
      `For questions or to exercise your rights, contact our Data Protection Officer / grievance officer.`,
    ].join("\n"),
  };
}

export type BreachNoticeRollup = {
  board: BreachNoticeStatus | null;
  principal: BreachNoticeStatus | null;
};

const RANK: Record<BreachNoticeStatus, number> = {
  draft: 0,
  approved: 1,
  dispatched: 2,
};

export type DispatchTransition = { dispatchedAt: Date | null; resync: boolean };

/**
 * Decide a notice's `dispatchedAt` and whether the incident's notified-at stamp
 * must be re-derived, given a status change. Entering `dispatched` stamps `now`;
 * leaving it clears the stamp; an unchanged dispatch-state preserves it. `resync`
 * is true exactly when the incident stamp could have changed.
 */
export function dispatchTransition(
  prevStatus: BreachNoticeStatus,
  nextStatus: BreachNoticeStatus,
  prevDispatchedAt: Date | null,
  now: Date,
): DispatchTransition {
  const entering = nextStatus === "dispatched" && prevStatus !== "dispatched";
  const leaving = nextStatus !== "dispatched" && prevStatus === "dispatched";
  return {
    dispatchedAt: entering ? now : leaving ? null : prevDispatchedAt,
    resync: entering || leaving,
  };
}

/** The most-advanced notice status present for each kind (null if none). */
export function breachNoticeRollup(
  notices: { kind: BreachNoticeKind; status: BreachNoticeStatus }[],
): BreachNoticeRollup {
  const best = (kind: BreachNoticeKind): BreachNoticeStatus | null => {
    const forKind = notices.filter((n) => n.kind === kind);
    if (forKind.length === 0) return null;
    return forKind.reduce<BreachNoticeStatus>(
      (acc, n) => (RANK[n.status] > RANK[acc] ? n.status : acc),
      "draft",
    );
  };
  return { board: best("board"), principal: best("principal") };
}
