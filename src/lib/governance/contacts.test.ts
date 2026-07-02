import { describe, it, expect } from "vitest";
import { governanceContactStatus, type ContactLike } from "./contacts";

const dpo = (over: Partial<ContactLike> = {}): ContactLike => ({
  role: "dpo",
  name: "Asha Rao",
  email: "dpo@acme.test",
  published: true,
  ...over,
});
const grv = (over: Partial<ContactLike> = {}): ContactLike => ({
  role: "grievance",
  name: "Ravi Kumar",
  email: "grievance@acme.test",
  published: false,
  ...over,
});

describe("governanceContactStatus", () => {
  it("both unset when there are no contacts", () => {
    expect(governanceContactStatus([])).toEqual({
      dpoDesignated: false,
      grievanceConfigured: false,
    });
  });

  it("DPO counts only when published", () => {
    expect(
      governanceContactStatus([dpo({ published: false })]).dpoDesignated,
    ).toBe(false);
    expect(
      governanceContactStatus([dpo({ published: true })]).dpoDesignated,
    ).toBe(true);
  });

  it("DPO requires both name and email", () => {
    expect(governanceContactStatus([dpo({ email: "  " })]).dpoDesignated).toBe(
      false,
    );
    expect(governanceContactStatus([dpo({ name: "" })]).dpoDesignated).toBe(
      false,
    );
  });

  it("grievance officer counts without being published (just reachable)", () => {
    expect(
      governanceContactStatus([grv({ published: false })]).grievanceConfigured,
    ).toBe(true);
  });

  it("resolves both roles independently", () => {
    const s = governanceContactStatus([dpo(), grv()]);
    expect(s).toEqual({ dpoDesignated: true, grievanceConfigured: true });
  });
});
