// Client-safe list of frameworks an external auditor can be engaged on. These
// are the independent products that have their own assessment + control set.
// (Mapped frameworks like ISO 27701 / RBI CSF are scored within DPDP and aren't
// separately auditable until they exist as standalone Framework rows.)
export const AUDITABLE_FRAMEWORKS = [
  { key: "dpdp", label: "DPDP Act 2023" },
  { key: "sebi_cscrf", label: "SEBI CSCRF" },
  { key: "iso_27001", label: "ISO/IEC 27001:2022" },
] as const;

export type AuditableFrameworkKey =
  (typeof AUDITABLE_FRAMEWORKS)[number]["key"];

export const AUDITABLE_FRAMEWORK_KEYS = AUDITABLE_FRAMEWORKS.map(
  (f) => f.key,
) as string[];

export function frameworkLabel(key: string): string {
  return AUDITABLE_FRAMEWORKS.find((f) => f.key === key)?.label ?? key;
}
