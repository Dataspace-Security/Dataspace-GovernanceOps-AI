// Pure provenance formatting for connector-sourced evidence. No DB imports so it
// stays unit-testable.

/**
 * A human-readable provenance line for evidence pulled from a connector, e.g.
 * "Collected from Microsoft 365 on 2026-06-15. <source note>". Keeps the audit
 * trail explicit since connector evidence has no public click-through URL.
 */
export function connectorProvenanceNote(
  providerLabel: string,
  collectedAtIsoDay: string,
  sourceNote: string | null,
): string {
  const base = `Collected from ${providerLabel} on ${collectedAtIsoDay}.`;
  const extra = (sourceNote ?? "").trim();
  return extra ? `${base} ${extra}` : base;
}
