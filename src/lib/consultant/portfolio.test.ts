import { describe, it, expect } from "vitest";
import {
  summarizePortfolio,
  sortPortfolio,
  type PortfolioRow,
} from "./portfolio";

const row = (
  clientName: string,
  state: PortfolioRow["state"],
  attentionCount: number,
  trustScore: number,
): PortfolioRow => ({
  clientOrgId: clientName,
  clientName,
  state,
  attentionCount,
  trustScore,
  dprOverdue: 0,
  incidentsOverdue: 0,
});

describe("summarizePortfolio", () => {
  it("counts clients at risk and totals attention items", () => {
    const rows = [
      row("A", "ok", 0, 80),
      row("B", "attention", 2, 60),
      row("C", "critical", 3, 40),
    ];
    expect(summarizePortfolio(rows)).toEqual({
      clients: 3,
      clientsAtRisk: 2,
      totalAttention: 5,
      avgTrustScore: 60,
    });
  });

  it("is all-clear for an empty book", () => {
    expect(summarizePortfolio([])).toEqual({
      clients: 0,
      clientsAtRisk: 0,
      totalAttention: 0,
      avgTrustScore: 0,
    });
  });
});

describe("sortPortfolio", () => {
  it("surfaces critical, then attention, then ok", () => {
    const rows = [
      row("A", "ok", 0, 90),
      row("B", "critical", 1, 50),
      row("C", "attention", 4, 70),
    ];
    expect(sortPortfolio(rows).map((r) => r.clientName)).toEqual([
      "B",
      "C",
      "A",
    ]);
  });

  it("breaks ties within a state by attention count", () => {
    const rows = [
      row("Low", "attention", 1, 70),
      row("High", "attention", 5, 70),
    ];
    expect(sortPortfolio(rows).map((r) => r.clientName)).toEqual([
      "High",
      "Low",
    ]);
  });
});
