import { describe, it, expect } from "vitest";
import {
  orgScope,
  mergeNotifications,
  type Notification,
} from "./notifications";

describe("orgScope (consultant isolation)", () => {
  it("regular users see only their own org", () => {
    expect(orgScope("ADMIN", "org-a", ["org-x", "org-y"])).toEqual(["org-a"]);
    expect(orgScope("MEMBER", "org-a", [])).toEqual(["org-a"]);
  });

  it("returns empty when a regular user has no org", () => {
    expect(orgScope("ADMIN", null, ["org-x"])).toEqual([]);
  });

  it("consultants roll up their engagement orgs (+ own), de-duped", () => {
    expect(
      orgScope("CONSULTANT", "org-a", ["org-x", "org-y", "org-a"]),
    ).toEqual(["org-a", "org-x", "org-y"]);
  });

  it("consultant with no own org sees only engagements", () => {
    expect(orgScope("CONSULTANT", null, ["org-x", "org-y"])).toEqual([
      "org-x",
      "org-y",
    ]);
  });

  it("super admin also rolls up engagements", () => {
    expect(orgScope("SUPER_ADMIN", "org-a", ["org-z"])).toEqual([
      "org-a",
      "org-z",
    ]);
  });
});

describe("mergeNotifications", () => {
  const mk = (id: string, timestamp: string): Notification => ({
    id,
    type: "regulatory",
    title: id,
    timestamp,
    href: "/x",
  });

  it("sorts newest-first and caps to the limit", () => {
    const out = mergeNotifications(
      [mk("a", "2026-01-01"), mk("c", "2026-03-01"), mk("b", "2026-02-01")],
      2,
    );
    expect(out.map((n) => n.id)).toEqual(["c", "b"]);
  });

  it("returns everything when under the limit", () => {
    expect(mergeNotifications([mk("a", "2026-01-01")]).length).toBe(1);
  });
});
