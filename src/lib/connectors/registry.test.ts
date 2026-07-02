import { describe, it, expect } from "vitest";
import {
  PROVIDERS,
  getProvider,
  mapEvidenceToItems,
  nextStatusOnEvidence,
  type ControlItem,
  type EvidenceDraft,
} from "./registry";

describe("provider registry", () => {
  it("exposes the Tier 1/2/3 providers + manual", () => {
    const keys = PROVIDERS.map((p) => p.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "m365",
        "google",
        "jira",
        "aws",
        "azure",
        "servicenow",
        "sharepoint",
        "manual",
      ]),
    );
  });

  it("marks manual as no-OAuth and others as OAuth", () => {
    expect(getProvider("manual")?.oauth).toBe(false);
    expect(getProvider("m365")?.oauth).toBe(true);
  });

  it("returns undefined for an unknown provider", () => {
    expect(getProvider("nope")).toBeUndefined();
  });
});

describe("mock evidence category hints", () => {
  // The canonical DPDP control categories evidence can attach to. A mock hint
  // that matches none of these silently misattaches (falls back to an arbitrary
  // free control), so guard the vocabulary here.
  const DPDP_CATEGORIES = [
    "consent management",
    "cross-border transfer",
    "data lifecycle",
    "data principal rights",
    "governance & accountability",
    "monitoring & improvement",
    "security safeguards",
    "third parties & processors",
    "training & awareness",
  ];

  it("every mock hint matches at least one real control category", () => {
    for (const p of PROVIDERS) {
      for (const draft of p.mockEvidence) {
        const hint = draft.categoryHint.toLowerCase();
        const matches = DPDP_CATEGORIES.some((c) => c.includes(hint));
        expect(
          matches,
          `${p.key}: "${draft.categoryHint}" → "${draft.label}"`,
        ).toBe(true);
      }
    }
  });
});

describe("mapEvidenceToItems", () => {
  const items: ControlItem[] = [
    { itemId: "a", category: "Security" },
    { itemId: "b", category: "Data protection" },
    { itemId: "c", category: "Access control" },
  ];

  it("matches drafts to items by category hint", () => {
    const drafts: EvidenceDraft[] = [
      { label: "MFA", categoryHint: "security" },
      { label: "Sharing", categoryHint: "data" },
    ];
    const out = mapEvidenceToItems(drafts, items);
    expect(out).toEqual([
      { itemId: "a", draft: drafts[0] },
      { itemId: "b", draft: drafts[1] },
    ]);
  });

  it("uses each item at most once", () => {
    const drafts: EvidenceDraft[] = [
      { label: "one", categoryHint: "security" },
      { label: "two", categoryHint: "security" },
    ];
    const out = mapEvidenceToItems(drafts, items);
    expect(new Set(out.map((o) => o.itemId)).size).toBe(out.length);
  });

  it("falls back to a free item when no category matches", () => {
    const drafts: EvidenceDraft[] = [
      { label: "x", categoryHint: "nonexistent-area" },
    ];
    const out = mapEvidenceToItems(drafts, items);
    expect(out).toHaveLength(1);
  });

  it("returns nothing when there are no items", () => {
    expect(mapEvidenceToItems([{ label: "x", categoryHint: "y" }], [])).toEqual(
      [],
    );
  });
});

describe("nextStatusOnEvidence", () => {
  it("advances not_implemented → partial", () => {
    expect(nextStatusOnEvidence("not_implemented")).toBe("partial");
  });

  it("leaves other statuses unchanged", () => {
    expect(nextStatusOnEvidence("partial")).toBe("partial");
    expect(nextStatusOnEvidence("implemented")).toBe("implemented");
    expect(nextStatusOnEvidence("na")).toBe("na");
  });
});
