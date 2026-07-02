import { describe, it, expect } from "vitest";
import { statusWhereForView } from "./action-center";

describe("statusWhereForView", () => {
  it("active excludes closed", () => {
    expect(statusWhereForView("active")).toEqual({ status: { not: "closed" } });
  });
  it("closed matches only closed", () => {
    expect(statusWhereForView("closed")).toEqual({ status: "closed" });
  });
  it("all applies no status filter", () => {
    expect(statusWhereForView("all")).toEqual({});
  });
});
