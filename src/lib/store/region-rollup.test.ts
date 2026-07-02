import { describe, it, expect } from "vitest";
import { regionRollup } from "./region-rollup";

const stores = [
  { region: "East", kind: "owned", vendorId: null },
  { region: "East", kind: "franchise", vendorId: "v1" },
  { region: "East", kind: "franchise", vendorId: "v2" },
  { region: "West", kind: "franchise", vendorId: "v3" },
  { region: null, kind: "owned", vendorId: null },
];
const trust = new Map([
  ["v1", 90],
  ["v2", 70],
  ["v3", 40],
]);
const dsr = new Map([["East", 3]]);

describe("regionRollup", () => {
  const rows = regionRollup(stores, trust, dsr);

  it("groups by region, sorted", () => {
    expect(rows.map((r) => r.region)).toEqual(["East", "Unassigned", "West"]);
  });
  it("counts owned vs franchise", () => {
    const east = rows.find((r) => r.region === "East")!;
    expect(east.stores).toBe(3);
    expect(east.ownedStores).toBe(1);
    expect(east.franchises).toBe(2);
  });
  it("averages franchise trust per region", () => {
    expect(rows.find((r) => r.region === "East")!.avgTrust).toBe(80);
    expect(rows.find((r) => r.region === "West")!.avgTrust).toBe(40);
  });
  it("avgTrust is null when no scored franchises", () => {
    expect(rows.find((r) => r.region === "Unassigned")!.avgTrust).toBeNull();
  });
  it("carries open DSR counts", () => {
    expect(rows.find((r) => r.region === "East")!.openDsrs).toBe(3);
    expect(rows.find((r) => r.region === "West")!.openDsrs).toBe(0);
  });
});
