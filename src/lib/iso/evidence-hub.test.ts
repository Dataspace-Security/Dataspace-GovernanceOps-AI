import { describe, it, expect } from "vitest";
import {
  buildEvidenceHub,
  sourceLabel,
  type RawHubEvidence,
  type RawHubSoa,
} from "./evidence-hub";

const NOW = new Date("2026-06-16T12:00:00Z");

const evidence: RawHubEvidence[] = [
  {
    id: "e1",
    controlCode: "A.5.1",
    label: "Access Control Policy v3",
    url: "https://example.com/acp",
    note: null,
    source: "manual",
    reviewedAt: new Date("2026-01-01"),
    validUntil: new Date("2027-01-01"), // far future → current
  },
  {
    id: "e2",
    controlCode: "A.5.10",
    label: "Old Backup Report",
    url: null,
    note: null,
    source: "manual",
    reviewedAt: null,
    validUntil: new Date("2024-01-01"), // past → expired
  },
  {
    id: "e3",
    controlCode: "A.8.1",
    label: "Endpoint config export",
    url: null,
    note: "from connector",
    source: "jira",
    reviewedAt: null,
    validUntil: new Date("2026-06-20"), // within 30 days → expiring
  },
  {
    id: "e4",
    controlCode: "A.6.1",
    label: "Background check SOP",
    url: null,
    note: null,
    source: "m365",
    reviewedAt: null,
    validUntil: null, // no expiry → none
  },
];

const soa: RawHubSoa[] = [
  { controlCode: "A.5.1", applicable: true, owner: "Asha Rao (CISO)" },
  { controlCode: "A.5.10", applicable: false, owner: null }, // excluded
  { controlCode: "A.8.1", applicable: true, owner: "" },
  // A.6.1 has no SoA row → defaults applicable=true, owner ""
];

describe("buildEvidenceHub", () => {
  it("returns an empty, all-zero shape with no evidence", () => {
    const hub = buildEvidenceHub([], [], NOW);
    expect(hub.rows).toHaveLength(0);
    expect(hub.kpis.totalEvidence).toBe(0);
    expect(hub.kpis.coveragePct).toBe(0);
    expect(hub.kpis.controlsWithEvidence).toBe(0);
    // No SoA rows → all 93 Annex A controls default applicable and are missing.
    expect(hub.kpis.applicableControls).toBe(93);
    expect(hub.kpis.controlsMissingEvidence).toBe(93);
    expect(hub.missing).toHaveLength(93);
  });

  it("classifies freshness per row and tallies stale = expired + expiring", () => {
    const { kpis } = buildEvidenceHub(evidence, soa, NOW);
    expect(kpis.totalEvidence).toBe(4);
    expect(kpis.current).toBe(1);
    expect(kpis.expiring).toBe(1);
    expect(kpis.expired).toBe(1);
    expect(kpis.none).toBe(1);
    expect(kpis.stale).toBe(2);
  });

  it("computes coverage + ownership over the APPLICABLE set (excludes A.5.10)", () => {
    const { kpis } = buildEvidenceHub(evidence, soa, NOW);
    // 93 controls minus the one excluded (A.5.10).
    expect(kpis.applicableControls).toBe(92);
    // A.5.1, A.8.1, A.6.1 are applicable + have evidence; A.5.10 excluded.
    expect(kpis.controlsWithEvidence).toBe(3);
    expect(kpis.coveragePct).toBe(Math.round((3 / 92) * 100));
    expect(kpis.ownedControls).toBe(1); // only A.5.1 has an owner
    expect(kpis.controlsMissingEvidence).toBe(92 - 3);
  });

  it("orders rows stale-first: expired → expiring → none → current", () => {
    const { rows } = buildEvidenceHub(evidence, soa, NOW);
    expect(rows.map((r) => r.id)).toEqual(["e2", "e3", "e4", "e1"]);
    expect(rows.map((r) => r.freshness)).toEqual([
      "expired",
      "expiring",
      "none",
      "current",
    ]);
  });

  it("enriches rows with catalog title/theme, SoA owner + applicability, source label, ISO dates", () => {
    const { rows } = buildEvidenceHub(evidence, soa, NOW);
    const byId = new Map(rows.map((r) => [r.id, r]));

    const r1 = byId.get("e1")!;
    expect(r1.controlTitle.length).toBeGreaterThan(0);
    expect(r1.controlTitle).not.toBe(r1.controlCode); // real catalog title
    expect(r1.theme).toBe("organizational");
    expect(r1.themeLabel).toBe("Organizational");
    expect(r1.owner).toBe("Asha Rao (CISO)");
    expect(r1.applicable).toBe(true);
    expect(r1.validUntil).toBe("2027-01-01");
    expect(r1.reviewedAt).toBe("2026-01-01");
    expect(r1.sourceLabel).toBe("Manual");

    const r2 = byId.get("e2")!;
    expect(r2.applicable).toBe(false); // excluded control, evidence still listed
    expect(r2.freshness).toBe("expired");

    const r4 = byId.get("e4")!;
    expect(r4.owner).toBe(""); // no SoA row
    expect(r4.applicable).toBe(true); // defaults true
    expect(r4.validUntil).toBeNull();
    expect(r4.freshness).toBe("none");
    expect(r4.theme).toBe("people"); // A.6.x
  });

  it("builds source + theme facets with counts (manual most common)", () => {
    const { sources, themes } = buildEvidenceHub(evidence, soa, NOW);
    expect(sources[0]).toMatchObject({ key: "manual", count: 2 });
    expect(new Set(sources.map((s) => s.key))).toEqual(
      new Set(["manual", "jira", "m365"]),
    );
    // Organizational appears twice (A.5.1, A.5.10), top of the theme facet.
    expect(themes[0]).toMatchObject({ key: "organizational", count: 2 });
  });

  it("only lists applicable controls in the missing-evidence gap list", () => {
    const { missing } = buildEvidenceHub(evidence, soa, NOW);
    const codes = new Set(missing.map((m) => m.code));
    expect(codes.has("A.5.1")).toBe(false); // has evidence
    expect(codes.has("A.5.10")).toBe(false); // excluded (not applicable)
    expect(codes.has("A.8.1")).toBe(false); // has evidence
  });
});

describe("sourceLabel", () => {
  it("maps manual + connector keys + unknown fallback", () => {
    expect(sourceLabel("manual")).toBe("Manual");
    expect(sourceLabel("totally-unknown-key")).toBe("totally-unknown-key");
    // A real provider key resolves to its registry label (not the raw key).
    expect(sourceLabel("jira")).not.toBe("jira");
  });
});
