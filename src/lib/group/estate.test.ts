import { describe, it, expect } from "vitest";
import { groupOversightStatus } from "./estate";

// Pure oversight-status thresholds — no DB import.

describe("groupOversightStatus", () => {
  it("is ok with no entities yet", () => {
    const r = groupOversightStatus({
      entities: 0,
      atRisk: 0,
      breachOverdueOrgs: 0,
      uncovered: 0,
    });
    expect(r.status).toBe("ok");
    expect(r.reason).toMatch(/no franchise/i);
  });

  it("is ok when every entity is in good standing", () => {
    const r = groupOversightStatus({
      entities: 5,
      atRisk: 0,
      breachOverdueOrgs: 0,
      uncovered: 0,
    });
    expect(r.status).toBe("ok");
    expect(r.reason).toMatch(/5 franchise/);
  });

  it("is critical when any franchise has an overdue breach notification", () => {
    const r = groupOversightStatus({
      entities: 5,
      atRisk: 2,
      breachOverdueOrgs: 1,
      uncovered: 0,
    });
    expect(r.status).toBe("critical");
    expect(r.reason).toMatch(/breach/i);
  });

  it("is attention for at-risk or unprovisioned franchises (no breach)", () => {
    expect(
      groupOversightStatus({
        entities: 5,
        atRisk: 2,
        breachOverdueOrgs: 0,
        uncovered: 0,
      }).status,
    ).toBe("attention");
    const unprov = groupOversightStatus({
      entities: 5,
      atRisk: 0,
      breachOverdueOrgs: 0,
      uncovered: 3,
    });
    expect(unprov.status).toBe("attention");
    expect(unprov.reason).toMatch(/unprovisioned/);
  });

  it("breach takes priority over at-risk/unprovisioned in the reason", () => {
    const r = groupOversightStatus({
      entities: 9,
      atRisk: 4,
      breachOverdueOrgs: 2,
      uncovered: 1,
    });
    expect(r.status).toBe("critical");
    expect(r.reason).toMatch(/2 franchises/);
  });
});
