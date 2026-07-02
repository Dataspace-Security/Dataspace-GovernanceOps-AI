import { describe, it, expect } from "vitest";
import { sourceBreakdown } from "./sources";

describe("sourceBreakdown", () => {
  const entries = [
    { source: "pos", granted: true },
    { source: "pos", granted: true },
    { source: "pos", granted: false },
    { source: "app", granted: true },
    { source: "website", granted: false },
    { source: "", granted: true },
  ];
  const rows = sourceBreakdown(entries);

  it("groups by source, sorted by volume desc", () => {
    expect(rows.map((r) => r.source)).toEqual([
      "pos",
      "app",
      "website",
      "unknown",
    ]);
  });
  it("computes grant rate per source", () => {
    expect(rows.find((r) => r.source === "pos")).toMatchObject({
      total: 3,
      granted: 2,
      rate: 67,
    });
    expect(rows.find((r) => r.source === "website")!.rate).toBe(0);
  });
  it("buckets empty source as unknown", () => {
    expect(rows.find((r) => r.source === "unknown")!.total).toBe(1);
  });
  it("handles no entries", () => {
    expect(sourceBreakdown([])).toEqual([]);
  });
});
