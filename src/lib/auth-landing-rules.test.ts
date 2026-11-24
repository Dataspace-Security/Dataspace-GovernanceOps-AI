import { describe, it, expect } from "vitest";
import { decideLanding, type LandingInput } from "./auth-landing-rules";

const base: LandingInput = {
  role: "MEMBER",
  orgId: "org_1",
  storeLocationId: null,
  emailVerified: true,
  groupCap: 0,
  orgName: "Acme",
  orgBillingPhone: "9876543210",
};

describe("decideLanding", () => {
  it("keeps unverified users in the flow regardless of role", () => {
    expect(decideLanding({ ...base, emailVerified: false })).toEqual({
      kind: "verify",
    });
    expect(
      decideLanding({ ...base, role: "SUPER_ADMIN", emailVerified: false }),
    ).toEqual({ kind: "verify" });
  });

  it("sends org-less roles to their own portals without onboarding", () => {
    expect(decideLanding({ ...base, role: "CONSULTANT", orgId: null })).toEqual(
      {
        kind: "go",
        path: "/consultant",
        area: "consultant",
      },
    );
    expect(
      decideLanding({ ...base, role: "EXTERNAL_AUDITOR", orgId: null }),
    ).toEqual({ kind: "go", path: "/auditor", area: "auditor" });
  });

  it("requires onboarding for org-scoped roles with no organisation", () => {
    expect(decideLanding({ ...base, role: "ADMIN", orgId: null })).toEqual({
      kind: "onboarding",
    });
    expect(decideLanding({ ...base, role: "MEMBER", orgId: null })).toEqual({
      kind: "onboarding",
    });
  });

  it("sends admins whose org has no billing mobile back to onboarding", () => {
    expect(
      decideLanding({ ...base, role: "ADMIN", orgBillingPhone: null }),
    ).toEqual({ kind: "onboarding", orgName: "Acme" });
    // Members are never asked for organisation details.
    expect(
      decideLanding({ ...base, role: "MEMBER", orgBillingPhone: null }).kind,
    ).toBe("go");
  });

  it("routes members and plain admins to the org workspace", () => {
    expect(decideLanding(base)).toEqual({
      kind: "go",
      path: "/frameworks",
      area: "org",
    });
    expect(decideLanding({ ...base, role: "ADMIN" })).toEqual({
      kind: "go",
      path: "/frameworks",
      area: "org",
    });
  });

  it("routes brand admins with managed entities to the group cockpit", () => {
    expect(decideLanding({ ...base, role: "ADMIN", groupCap: 3 })).toEqual({
      kind: "go",
      path: "/group",
      area: "group",
    });
    // Entitlement alone is not enough — members never get the cockpit.
    expect(decideLanding({ ...base, role: "MEMBER", groupCap: 3 })).toEqual(
      expect.objectContaining({ path: "/frameworks" }),
    );
  });

  it("routes store managers to their store, or blocks when none is assigned", () => {
    expect(
      decideLanding({
        ...base,
        role: "STORE_MANAGER",
        storeLocationId: "st_1",
      }),
    ).toEqual({ kind: "go", path: "/store", area: "store" });
    expect(decideLanding({ ...base, role: "STORE_MANAGER" })).toEqual({
      kind: "blocked",
      reason: "no_store",
    });
  });

  it("treats the platform super admin as its own area", () => {
    expect(
      decideLanding({ ...base, role: "SUPER_ADMIN", groupCap: 5 }),
    ).toEqual({
      kind: "go",
      path: "/frameworks",
      area: "platform",
    });
  });
});
