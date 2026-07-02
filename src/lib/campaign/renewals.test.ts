import { describe, it, expect } from "vitest";
import { collectRenewals } from "./renewals";

describe("collectRenewals", () => {
  const now = new Date("2026-06-14T00:00:00Z");
  const d = (s: string) => new Date(s + "T00:00:00Z");

  const dpas = [
    { label: "Mumbai 01", date: d("2026-05-01") }, // overdue
    { label: "Pune 02", date: d("2026-07-01") }, // upcoming (within 90d)
    { label: "Delhi 08", date: d("2027-01-01") }, // beyond horizon → excluded
    { label: "No expiry", date: null }, // excluded
  ];
  const attestations = [{ label: "Kolkata 01", date: d("2026-06-20") }];

  const items = collectRenewals(dpas, attestations, now);

  it("includes overdue + within-horizon, excludes beyond-horizon and null", () => {
    expect(items.map((i) => i.label)).toEqual([
      "Mumbai 01",
      "Kolkata 01",
      "Pune 02",
    ]);
  });
  it("flags overdue", () => {
    expect(items.find((i) => i.label === "Mumbai 01")!.overdue).toBe(true);
    expect(items.find((i) => i.label === "Pune 02")!.overdue).toBe(false);
  });
  it("labels the kind", () => {
    expect(items.find((i) => i.label === "Kolkata 01")!.kind).toBe(
      "Attestation renewal",
    );
    expect(items.find((i) => i.label === "Mumbai 01")!.kind).toBe(
      "DPA renewal",
    );
  });
  it("computes daysUntil (negative when overdue)", () => {
    expect(items.find((i) => i.label === "Mumbai 01")!.daysUntil).toBeLessThan(
      0,
    );
    expect(items.find((i) => i.label === "Pune 02")!.daysUntil).toBeGreaterThan(
      0,
    );
  });
});
