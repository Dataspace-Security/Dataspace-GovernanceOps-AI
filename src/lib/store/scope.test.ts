import { describe, it, expect } from "vitest";
import { evaluateStoreScope, assertSameStore } from "./scope-rules";

describe("evaluateStoreScope", () => {
  it("grants scope to a STORE_MANAGER with an org + store", () => {
    const s = evaluateStoreScope("STORE_MANAGER", "org-1", "store-1");
    expect(s).toEqual({ ok: true, orgId: "org-1", storeLocationId: "store-1" });
  });

  it("rejects non-store-manager roles", () => {
    for (const role of [
      "ADMIN",
      "MEMBER",
      "CONSULTANT",
      "SUPER_ADMIN",
    ] as const) {
      const s = evaluateStoreScope(role, "org-1", "store-1");
      expect(s.ok).toBe(false);
      if (!s.ok) expect(s.status).toBe(403);
    }
  });

  it("rejects a store manager with no store assigned", () => {
    const s = evaluateStoreScope("STORE_MANAGER", "org-1", null);
    expect(s.ok).toBe(false);
    if (!s.ok) expect(s.error).toMatch(/store/i);
  });

  it("rejects a store manager with no org", () => {
    const s = evaluateStoreScope("STORE_MANAGER", null, "store-1");
    expect(s.ok).toBe(false);
  });
});

describe("assertSameStore (isolation)", () => {
  const scope = evaluateStoreScope("STORE_MANAGER", "org-1", "store-1");

  it("allows a row from the scoped store", () => {
    expect(assertSameStore(scope, "store-1")).toBe(true);
  });

  it("blocks a row from another store", () => {
    expect(assertSameStore(scope, "store-2")).toBe(false);
  });

  it("blocks a row with no store", () => {
    expect(assertSameStore(scope, null)).toBe(false);
  });

  it("blocks everything when scope is denied", () => {
    const denied = evaluateStoreScope("ADMIN", "org-1", "store-1");
    expect(assertSameStore(denied, "store-1")).toBe(false);
  });
});
