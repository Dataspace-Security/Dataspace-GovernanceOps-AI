import { describe, it, expect } from "vitest";
import {
  normalizeCountry,
  isRestricted,
  crossBorderRollup,
  crossBorderReadiness,
} from "./cross-border";

const restricted = ["Country X", "ATLANTIS"];

describe("isRestricted", () => {
  it("matches case- and whitespace-insensitively", () => {
    expect(isRestricted(" country x ", restricted)).toBe(true);
    expect(isRestricted("atlantis", restricted)).toBe(true);
    expect(isRestricted("Germany", restricted)).toBe(false);
  });
  it("accepts a prebuilt Set", () => {
    expect(isRestricted("atlantis", new Set(["atlantis"]))).toBe(true);
  });
});

describe("normalizeCountry", () => {
  it("trims + lowercases", () => {
    expect(normalizeCountry("  Germany ")).toBe("germany");
  });
});

const t = (
  destination: string,
  basis: string | null,
  status: "active" | "ceased" = "active",
) => ({ destination, basis, status });

describe("crossBorderRollup", () => {
  it("counts active, restricted and missing-basis (ignoring ceased)", () => {
    const r = crossBorderRollup(
      [
        t("Germany", "adequacy"),
        t("Atlantis", "contract"), // restricted
        t("USA", null), // missing basis
        t("Country X", "contract", "ceased"), // ceased → ignored
      ],
      restricted,
    );
    expect(r).toEqual({
      active: 3,
      total: 4,
      restricted: 1,
      missingBasis: 1,
      unapproved: 0, // no approval field → not counted (legacy callers)
    });
  });

  it("counts active transfers not yet approved through the §16 gate", () => {
    const r = crossBorderRollup(
      [
        {
          destination: "Germany",
          basis: "adequacy",
          status: "active" as const,
          approval: "draft" as const,
        },
        {
          destination: "France",
          basis: "adequacy",
          status: "active" as const,
          approval: "pending" as const,
        },
        {
          destination: "Spain",
          basis: "adequacy",
          status: "active" as const,
          approval: "approved" as const,
        },
        {
          destination: "Italy",
          basis: "adequacy",
          status: "active" as const,
          approval: "rejected" as const,
        },
        // ceased transfers never count, even when unapproved:
        {
          destination: "USA",
          basis: "adequacy",
          status: "ceased" as const,
          approval: "draft" as const,
        },
      ],
      restricted,
    );
    // draft + pending + rejected are unapproved; approved and ceased are not.
    expect(r.unapproved).toBe(3);
  });
});

describe("crossBorderReadiness", () => {
  it("configured when ≥1 active transfer, all with basis, none restricted", () => {
    const r = crossBorderReadiness([t("Germany", "adequacy")], restricted);
    expect(r.configured).toBe(true);
    expect(r.missing).toEqual([]);
  });
  it("not configured with no transfers recorded", () => {
    const r = crossBorderReadiness([], restricted);
    expect(r.configured).toBe(false);
    expect(r.missing[0]).toContain("Record your cross-border transfers");
  });
  it("flags missing basis and restricted destinations", () => {
    const r = crossBorderReadiness(
      [t("USA", null), t("Atlantis", "contract")],
      restricted,
    );
    expect(r.configured).toBe(false);
    expect(r.missing).toHaveLength(2);
    expect(r.restricted).toBe(1);
    expect(r.missingBasis).toBe(1);
  });
});
