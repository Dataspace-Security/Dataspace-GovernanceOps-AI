import { describe, it, expect } from "vitest";
import {
  clientsRemaining,
  canOnboardClient,
  planReassignment,
} from "./capacity";

describe("client capacity", () => {
  it("treats null maxClients as unlimited", () => {
    expect(clientsRemaining({ activeClients: 99, maxClients: null })).toBe(
      Infinity,
    );
    expect(canOnboardClient({ activeClients: 99, maxClients: null })).toBe(
      true,
    );
  });

  it("blocks at the cap, allows below it", () => {
    expect(canOnboardClient({ activeClients: 4, maxClients: 5 })).toBe(true);
    expect(canOnboardClient({ activeClients: 5, maxClients: 5 })).toBe(false);
    expect(canOnboardClient({ activeClients: 6, maxClients: 5 })).toBe(false);
  });

  it("never reports negative remaining", () => {
    expect(clientsRemaining({ activeClients: 8, maxClients: 5 })).toBe(0);
  });

  it("a zero cap blocks all onboarding", () => {
    expect(canOnboardClient({ activeClients: 0, maxClients: 0 })).toBe(false);
  });
});

describe("planReassignment", () => {
  const ok = {
    capacity: { activeClients: 1, maxClients: 5 },
    licenses: [{ frameworkKey: "sebi_cscrf", seatsTotal: 3, seatsUsed: 1 }],
  };

  it("approves when the gainer has capacity + a free seat per framework", () => {
    const plan = planReassignment({
      clientFrameworks: ["sebi_cscrf"],
      to: ok,
    });
    expect(plan.ok).toBe(true);
    expect(plan.blockers).toEqual([]);
    expect(plan.frameworksToMigrate).toEqual(["sebi_cscrf"]);
  });

  it("approves a client with no consultant-sourced frameworks", () => {
    expect(planReassignment({ clientFrameworks: [], to: ok }).ok).toBe(true);
  });

  it("blocks when the gainer is at their client limit", () => {
    const plan = planReassignment({
      clientFrameworks: [],
      to: { ...ok, capacity: { activeClients: 5, maxClients: 5 } },
    });
    expect(plan.ok).toBe(false);
    expect(plan.blockers[0]).toMatch(/client limit/i);
  });

  it("blocks when the gainer lacks the framework license", () => {
    const plan = planReassignment({
      clientFrameworks: ["sebi_cscrf"],
      to: { capacity: { activeClients: 0, maxClients: 5 }, licenses: [] },
    });
    expect(plan.ok).toBe(false);
    expect(plan.blockers[0]).toMatch(/no sebi_cscrf license/i);
  });

  it("blocks when the gainer has no free seat", () => {
    const plan = planReassignment({
      clientFrameworks: ["sebi_cscrf"],
      to: {
        capacity: { activeClients: 0, maxClients: 5 },
        licenses: [{ frameworkKey: "sebi_cscrf", seatsTotal: 2, seatsUsed: 2 }],
      },
    });
    expect(plan.ok).toBe(false);
    expect(plan.blockers[0]).toMatch(/no free sebi_cscrf seat/i);
  });
});
