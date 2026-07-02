// Framework filter constants + a pure normaliser, usable from BOTH server and
// client (no "use client" — so server pages can import normalizeFramework).

export const FRAMEWORK_OPTIONS = [
  "all",
  "dpdp",
  "sebi_cscrf",
  "iso_27001",
  "accessibility",
] as const;

export type FrameworkFilter = (typeof FRAMEWORK_OPTIONS)[number];

export function normalizeFramework(value?: string): FrameworkFilter {
  return FRAMEWORK_OPTIONS.includes(value as FrameworkFilter)
    ? (value as FrameworkFilter)
    : "all";
}
