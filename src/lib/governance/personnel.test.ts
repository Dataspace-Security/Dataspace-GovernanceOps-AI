import { describe, it, expect } from "vitest";
import {
  trainingCoverage,
  accessRevoked,
  staleAccess,
  staleAccessCount,
  type PersonnelLike,
} from "./personnel";

const p = (over: Partial<PersonnelLike>): PersonnelLike => ({
  id: "x",
  status: "active",
  accessCount: 0,
  ackedVersionIds: [],
  ...over,
});

describe("trainingCoverage", () => {
  it("is 0 without a published training version", () => {
    expect(trainingCoverage([p({ ackedVersionIds: ["v1"] })], null)).toBe(0);
  });

  it("counts only active staff, against the current version", () => {
    const people = [
      p({ id: "a", ackedVersionIds: ["v1"] }),
      p({ id: "b", ackedVersionIds: [] }),
      p({ id: "c", ackedVersionIds: ["v0"] }), // acked an old version
      p({ id: "d", status: "offboarded", ackedVersionIds: [] }), // excluded
    ];
    // active = a,b,c (3); acked v1 = a → 33%
    expect(trainingCoverage(people, "v1")).toBe(33);
  });

  it("is 100 when every active person acked", () => {
    const people = [
      p({ id: "a", ackedVersionIds: ["v1"] }),
      p({ id: "b", ackedVersionIds: ["v1"] }),
    ];
    expect(trainingCoverage(people, "v1")).toBe(100);
  });
});

describe("offboarding access hygiene", () => {
  it("accessRevoked only for offboarded with zero access", () => {
    expect(accessRevoked(p({ status: "offboarded", accessCount: 0 }))).toBe(
      true,
    );
    expect(accessRevoked(p({ status: "offboarded", accessCount: 2 }))).toBe(
      false,
    );
    expect(accessRevoked(p({ status: "active", accessCount: 0 }))).toBe(false);
  });

  it("staleAccess flags offboarded staff who still hold access", () => {
    expect(staleAccess(p({ status: "offboarded", accessCount: 1 }))).toBe(true);
    expect(staleAccess(p({ status: "active", accessCount: 5 }))).toBe(false);
    const people = [
      p({ status: "offboarded", accessCount: 1 }),
      p({ status: "offboarded", accessCount: 0 }),
      p({ status: "active", accessCount: 3 }),
    ];
    expect(staleAccessCount(people)).toBe(1);
  });
});
