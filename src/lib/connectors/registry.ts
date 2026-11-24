import type { ItemStatus } from "@prisma/client";

/**
 * Sprint 24 — connector framework. Providers are declarative adapters. Without
 * OAuth credentials they run in **mock mode**: `mockEvidence` is synthesised
 * into Evidence rows so the automation UX, worker and tests are exercisable
 * with no external secrets. Real OAuth is wired per-provider when creds land.
 *
 * API-14 (docs/review/2026-11-22): the synthetic fallback is a
 * dev/demo-only convenience. It is gated by `chooseEvidenceSource` /
 * `simulatedEvidenceAllowed` (CONNECTOR_MOCK=1, never in production), the
 * rows it writes are marked `isSimulated`, and they are excluded from
 * scoring and regulator-facing exports.
 */

export type ConnectorKind = "evidence" | "ticketing" | "manual";

export type EvidenceDraft = {
  label: string;
  /** Substring matched (case-insensitive) against a control's category. */
  categoryHint: string;
  note?: string;
};

export type ProviderDef = {
  key: string;
  label: string;
  tier: 1 | 2 | 3;
  kind: ConnectorKind;
  /** True when the provider requires OAuth creds (mock until provided). */
  oauth: boolean;
  /** Synthetic evidence used in mock mode. */
  mockEvidence: EvidenceDraft[];
};

export const PROVIDERS: ProviderDef[] = [
  {
    key: "m365",
    label: "Microsoft 365",
    tier: 1,
    kind: "evidence",
    oauth: true,
    mockEvidence: [
      { label: "Entra ID MFA policy export", categoryHint: "security" },
      { label: "Unified audit log enabled", categoryHint: "security" },
      { label: "DLP file policy report", categoryHint: "data" },
    ],
  },
  {
    key: "google",
    label: "Google Workspace",
    tier: 1,
    kind: "evidence",
    oauth: true,
    mockEvidence: [
      { label: "2-Step Verification enforcement", categoryHint: "security" },
      { label: "Drive external-sharing policy", categoryHint: "data" },
    ],
  },
  {
    key: "jira",
    label: "Jira",
    tier: 1,
    kind: "ticketing",
    oauth: true,
    mockEvidence: [],
  },
  {
    key: "aws",
    label: "AWS",
    tier: 2,
    kind: "evidence",
    oauth: true,
    mockEvidence: [
      // categoryHint must be a substring of a real control category (e.g.
      // "security safeguards") or the draft falls back to an arbitrary free
      // control. "access" matched no DPDP category → IAM evidence misattached.
      { label: "IAM password policy", categoryHint: "security" },
      { label: "S3 default encryption report", categoryHint: "security" },
      { label: "CloudTrail logging enabled", categoryHint: "security" },
    ],
  },
  {
    key: "azure",
    label: "Microsoft Azure",
    tier: 2,
    kind: "evidence",
    oauth: true,
    mockEvidence: [
      { label: "Azure Policy compliance export", categoryHint: "security" },
      { label: "Storage encryption status", categoryHint: "data" },
    ],
  },
  {
    key: "servicenow",
    label: "ServiceNow",
    tier: 3,
    kind: "ticketing",
    oauth: true,
    mockEvidence: [],
  },
  {
    key: "sharepoint",
    label: "SharePoint",
    tier: 3,
    kind: "evidence",
    oauth: true,
    mockEvidence: [
      { label: "Approved policy document set", categoryHint: "governance" },
    ],
  },
  {
    key: "manual",
    label: "Manual / CSV import",
    tier: 1,
    kind: "manual",
    oauth: false,
    mockEvidence: [],
  },
];

export function getProvider(key: string): ProviderDef | undefined {
  return PROVIDERS.find((p) => p.key === key);
}

export type ControlItem = {
  itemId: string;
  category: string;
};

/**
 * Pure mapping: pair each evidence draft to a control item whose category
 * matches the hint (case-insensitive substring), each item used at most once.
 * Unmatched drafts fall back to the next free item so a sync always lands.
 */
export function mapEvidenceToItems(
  drafts: EvidenceDraft[],
  items: ControlItem[],
): { itemId: string; draft: EvidenceDraft }[] {
  const used = new Set<string>();
  const out: { itemId: string; draft: EvidenceDraft }[] = [];

  const take = (pred: (i: ControlItem) => boolean): ControlItem | undefined =>
    items.find((i) => !used.has(i.itemId) && pred(i));

  for (const draft of drafts) {
    const hint = draft.categoryHint.toLowerCase();
    const match =
      take((i) => i.category.toLowerCase().includes(hint)) ?? take(() => true);
    if (match) {
      used.add(match.itemId);
      out.push({ itemId: match.itemId, draft });
    }
  }
  return out;
}

/** Pure rule: arriving evidence advances a not-yet-started control to partial. */
export function nextStatusOnEvidence(current: ItemStatus): ItemStatus {
  return current === "not_implemented" ? "partial" : current;
}
