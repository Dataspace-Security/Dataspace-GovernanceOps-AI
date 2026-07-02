import { describe, it, expect } from "vitest";
import { orgAccessDecision } from "./org-access";

describe("orgAccessDecision", () => {
  it("redirects consultants to their portal and never mints an org", () => {
    // The whole point of the fix: a consultant (org-less by design) must not
    // hit the mint branch.
    expect(orgAccessDecision("CONSULTANT", null)).toEqual({
      action: "redirect",
      path: "/consultant",
    });
    expect(orgAccessDecision("CONSULTANT", undefined)).toEqual({
      action: "redirect",
      path: "/consultant",
    });
  });

  it("redirects consultants even if they somehow already have an orgId", () => {
    expect(orgAccessDecision("CONSULTANT", "org_legacy")).toEqual({
      action: "redirect",
      path: "/consultant",
    });
  });

  it("redirects external auditors to the auditor portal (unchanged behaviour)", () => {
    expect(orgAccessDecision("EXTERNAL_AUDITOR", null)).toEqual({
      action: "redirect",
      path: "/auditor",
    });
    expect(orgAccessDecision("EXTERNAL_AUDITOR", "org_x")).toEqual({
      action: "redirect",
      path: "/auditor",
    });
  });

  it("uses the existing org for normal roles", () => {
    expect(orgAccessDecision("ADMIN", "org_1")).toEqual({
      action: "use",
      orgId: "org_1",
    });
    expect(orgAccessDecision("MEMBER", "org_2")).toEqual({
      action: "use",
      orgId: "org_2",
    });
    expect(orgAccessDecision("SUPER_ADMIN", "org_3")).toEqual({
      action: "use",
      orgId: "org_3",
    });
  });

  it("mints an org for a normal role that has none yet", () => {
    expect(orgAccessDecision("ADMIN", null)).toEqual({ action: "mint" });
    expect(orgAccessDecision("MEMBER", undefined)).toEqual({ action: "mint" });
  });
});
