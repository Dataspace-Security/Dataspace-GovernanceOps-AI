import { describe, it, expect } from "vitest";
import {
  competenceRollup,
  competenceReviewItems,
  hasCompetenceEvidence,
  isCompetenceMet,
  type CompetenceLite,
} from "./competence";

const NOW = new Date("2026-06-16T00:00:00.000Z");
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe("iso/competence rollup", () => {
  it("an empty register is undefined with no evidence", () => {
    const r = competenceRollup([], NOW);
    expect(r.total).toBe(0);
    expect(r.defined).toBe(false);
    expect(r.hasEvidence).toBe(false);
    expect(r.metPct).toBe(0);
    expect(r.overdueReviews).toBe(0);
  });

  it("counts met / gap / in-progress, evidence and met%", () => {
    const rows: CompetenceLite[] = [
      { status: "met", evidenceRef: "ISO 27001 LA cert", nextReviewDate: null },
      { status: "met", evidenceRef: "  ", nextReviewDate: null }, // met but no evidence retained
      { status: "in_progress", evidenceRef: null, nextReviewDate: null },
      { status: "planned", evidenceRef: null, nextReviewDate: null },
      { status: "gap", evidenceRef: null, nextReviewDate: null },
    ];
    const r = competenceRollup(rows, NOW);
    expect(r.total).toBe(5);
    expect(r.met).toBe(2);
    expect(r.gaps).toBe(1);
    expect(r.inProgress).toBe(2);
    expect(r.withEvidence).toBe(1); // only the non-blank evidenceRef
    expect(r.defined).toBe(true);
    expect(r.hasEvidence).toBe(true);
    expect(r.metPct).toBe(40); // 2/5
  });

  it("hasEvidence is false when records exist but none retain evidence", () => {
    const r = competenceRollup(
      [{ status: "met", evidenceRef: "   ", nextReviewDate: null }],
      NOW,
    );
    expect(r.defined).toBe(true);
    expect(r.hasEvidence).toBe(false); // met, but no documented evidence (7.2 d)
  });

  it("flags overdue review dates", () => {
    const rows: CompetenceLite[] = [
      { status: "met", evidenceRef: "x", nextReviewDate: day("2025-01-01") }, // past
      { status: "met", evidenceRef: "x", nextReviewDate: day("2027-01-01") }, // future
      { status: "met", evidenceRef: "x", nextReviewDate: null }, // none
    ];
    expect(competenceRollup(rows, NOW).overdueReviews).toBe(1);
  });

  it("helpers behave", () => {
    expect(isCompetenceMet("met")).toBe(true);
    expect(isCompetenceMet("gap")).toBe(false);
    expect(hasCompetenceEvidence({ evidenceRef: "cert.pdf" })).toBe(true);
    expect(hasCompetenceEvidence({ evidenceRef: " " })).toBe(false);
    expect(hasCompetenceEvidence({ evidenceRef: null })).toBe(false);
  });
});

describe("iso/competence calendar", () => {
  it("derives overdue/due/upcoming review entries, skipping date-less rows", () => {
    const items = competenceReviewItems(
      [
        {
          id: "a",
          roleTitle: "ISMS Manager",
          personName: "Asha",
          nextReviewDate: day("2025-01-01"),
        }, // overdue
        {
          id: "b",
          roleTitle: "SOC Analyst",
          personName: null,
          nextReviewDate: day("2026-06-30"),
        }, // within 30d → due
        {
          id: "c",
          roleTitle: "Auditor",
          personName: null,
          nextReviewDate: day("2026-12-01"),
        }, // upcoming
        {
          id: "d",
          roleTitle: "Dev",
          personName: null,
          nextReviewDate: null,
        }, // skipped
      ],
      NOW,
    );
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due", "upcoming"]);
    expect(items[0].type).toBe("competence_review");
    expect(items[0].title).toContain("ISMS Manager");
    expect(items[0].title).toContain("Asha");
    expect(items[0].id).toBe("comp-a");
  });
});
