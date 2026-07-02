import { describe, it, expect } from "vitest";
import {
  classifyOrg,
  isApplicable,
  selectControls,
  statusScore,
  maturityFromScore,
  controlScores,
  scoreAssessment,
  computeBlocked,
  estimate,
  buildActionPlan,
  highPriorityGapCount,
} from "./index";
import type { EngineControl, EngineItem, ProfileFlags } from "./types";

const baseFlags: ProfileFlags = {
  govtEntity: false,
  likelySDF: false,
  usesProcessors: false,
  crossBorder: false,
  doesMarketing: false,
  processesChildren: false,
  processesEmployees: false,
  rbiRegulated: false,
  sebiRegulated: false,
  irdaiRegulated: false,
  telecom: false,
  healthcare: false,
  customerType: "B2C",
};

function ctrl(p: Partial<EngineControl> & { id: string }): EngineControl {
  return {
    code: p.code ?? p.id,
    category: "General",
    title: p.title ?? p.id,
    riskWeight: 3,
    applicabilityRules: { always: true },
    owner: null,
    frameworkIds: ["dpdp"],
    dependsOn: [],
    ...p,
  };
}

describe("classifyOrg", () => {
  it("classifies a government entity", () => {
    expect(classifyOrg({ ...baseFlags, govtEntity: true }).role).toBe(
      "govt_entity",
    );
  });

  it("classifies a Significant Data Fiduciary with reasons", () => {
    const c = classifyOrg({
      ...baseFlags,
      likelySDF: true,
      healthcare: true,
      processesChildren: true,
      crossBorder: true,
      rbiRegulated: true,
    });
    expect(c.role).toBe("significant_data_fiduciary");
    expect(c.rationale).toContain("health data");
    expect(c.rationale).toContain("children");
  });

  it("classifies SDF with the generic reason when no specific factors", () => {
    const c = classifyOrg({ ...baseFlags, likelySDF: true });
    expect(c.role).toBe("significant_data_fiduciary");
    expect(c.rationale).toContain("volume");
  });

  it("classifies a B2B processor-only org as data_processor", () => {
    expect(
      classifyOrg({
        ...baseFlags,
        usesProcessors: true,
        customerType: "B2B",
        processesEmployees: false,
      }).role,
    ).toBe("data_processor");
  });

  it("defaults to data_fiduciary", () => {
    expect(classifyOrg(baseFlags).role).toBe("data_fiduciary");
    // B2B that also processes employee data is still a fiduciary, not processor
    expect(
      classifyOrg({
        ...baseFlags,
        usesProcessors: true,
        customerType: "B2B",
        processesEmployees: true,
      }).role,
    ).toBe("data_fiduciary");
  });
});

describe("isApplicable", () => {
  it("always rule is always applicable", () => {
    expect(isApplicable({ always: true }, baseFlags)).toBe(true);
  });
  it("when rule matches only when the flag matches", () => {
    expect(isApplicable({ when: { processesChildren: true } }, baseFlags)).toBe(
      false,
    );
    expect(
      isApplicable(
        { when: { processesChildren: true } },
        { ...baseFlags, processesChildren: true },
      ),
    ).toBe(true);
  });
  it("when rule requires every condition to match", () => {
    const rule = { when: { usesProcessors: true, crossBorder: true } };
    expect(isApplicable(rule, { ...baseFlags, usesProcessors: true })).toBe(
      false,
    );
    expect(
      isApplicable(rule, {
        ...baseFlags,
        usesProcessors: true,
        crossBorder: true,
      }),
    ).toBe(true);
  });
});

describe("selectControls", () => {
  const controls = [
    ctrl({ id: "a", applicabilityRules: { always: true } }),
    ctrl({
      id: "b",
      applicabilityRules: { when: { processesChildren: true } },
    }),
    ctrl({ id: "c", frameworkIds: ["fwB"] }),
  ];
  it("filters by applicability and framework scope", () => {
    const selected = selectControls(controls, baseFlags, ["dpdp"]);
    expect(selected.map((c) => c.id)).toEqual(["a"]);
  });
  it("includes a 'when' control once its flag is set", () => {
    const selected = selectControls(
      controls,
      { ...baseFlags, processesChildren: true },
      ["dpdp"],
    );
    expect(selected.map((c) => c.id).sort()).toEqual(["a", "b"]);
  });
  it("includes controls mapped to a selected non-DPDP framework", () => {
    const selected = selectControls(controls, baseFlags, ["dpdp", "fwB"]);
    expect(selected.map((c) => c.id).sort()).toEqual(["a", "c"]);
  });
});

describe("statusScore & maturityFromScore", () => {
  it("maps statuses to scores (na excluded)", () => {
    expect(statusScore("implemented")).toBe(100);
    expect(statusScore("partial")).toBe(50);
    expect(statusScore("not_implemented")).toBe(0);
    expect(statusScore("na")).toBeNull();
  });
  it("maps scores to maturity bands across all levels", () => {
    expect(maturityFromScore(10)).toBe("L1_ad_hoc");
    expect(maturityFromScore(30)).toBe("L2_developing");
    expect(maturityFromScore(50)).toBe("L3_managed");
    expect(maturityFromScore(70)).toBe("L4_measured");
    expect(maturityFromScore(95)).toBe("L5_optimized");
  });
});

describe("controlScores", () => {
  const controls = [ctrl({ id: "a" }), ctrl({ id: "b" })];
  it("averages applicable, non-na items; na-only → null", () => {
    const items: EngineItem[] = [
      { controlId: "a", status: "implemented", applicable: true },
      { controlId: "a", status: "not_implemented", applicable: true },
      { controlId: "a", status: "na", applicable: true },
      { controlId: "b", status: "na", applicable: true },
    ];
    const scores = controlScores(controls, items);
    expect(scores.get("a")).toBe(50); // (100 + 0) / 2
    expect(scores.get("b")).toBeNull();
  });
  it("ignores items marked not applicable", () => {
    const items: EngineItem[] = [
      { controlId: "a", status: "implemented", applicable: false },
    ];
    expect(controlScores(controls, items).get("a")).toBeNull();
  });
});

describe("scoreAssessment", () => {
  const controls = [
    ctrl({
      id: "a",
      category: "Governance",
      riskWeight: 4,
      frameworkIds: ["dpdp"],
    }),
    ctrl({
      id: "b",
      category: "Security",
      riskWeight: 2,
      frameworkIds: ["dpdp", "fwB"],
    }),
  ];
  const items: EngineItem[] = [
    { controlId: "a", status: "implemented", applicable: true },
    { controlId: "b", status: "not_implemented", applicable: true },
  ];
  it("computes weighted overall, per-framework and per-category", () => {
    const r = scoreAssessment(controls, items, ["dpdp", "fwB"]);
    // weighted: (100*4 + 0*2) / 6 = 67
    expect(r.overall).toBe(67);
    expect(r.readinessScore).toBe(67);
    expect(r.perFramework.find((f) => f.frameworkId === "fwB")?.score).toBe(0);
    expect(r.perCategory.find((c) => c.category === "Governance")?.score).toBe(
      100,
    );
    expect(r.applicableItems).toBe(2);
    expect(r.implementedItems).toBe(1);
    expect(r.openGaps).toBe(1);
  });
  it("returns 0 overall when there are no scorable items", () => {
    const r = scoreAssessment(controls, [], ["dpdp"]);
    expect(r.overall).toBe(0);
    expect(r.maturityLevel).toBe("L1_ad_hoc");
  });
});

describe("crosswalk: answer once → many frameworks", () => {
  // Two frameworks share most controls, but a DPDP-specific control (e.g. the
  // s.14 nominee right) is NOT mapped to framework B. A single answer set must
  // therefore produce two *different* per-framework scores.
  const controls = [
    ctrl({ id: "shared1", riskWeight: 3, frameworkIds: ["dpdp", "fwB"] }),
    ctrl({ id: "shared2", riskWeight: 3, frameworkIds: ["dpdp", "fwB"] }),
    ctrl({ id: "dpdp-only", riskWeight: 3, frameworkIds: ["dpdp"] }), // nominee
  ];
  const items: EngineItem[] = [
    { controlId: "shared1", status: "implemented", applicable: true },
    { controlId: "shared2", status: "implemented", applicable: true },
    { controlId: "dpdp-only", status: "not_implemented", applicable: true },
  ];

  it("scores DPDP and framework B differently from identical answers", () => {
    const r = scoreAssessment(controls, items, ["dpdp", "fwB"]);
    const dpdp = r.perFramework.find((f) => f.frameworkId === "dpdp")?.score;
    const iso = r.perFramework.find((f) => f.frameworkId === "fwB")?.score;
    // DPDP: (100+100+0)/3 = 67. Framework B sees only the two shared (implemented) = 100.
    expect(dpdp).toBe(67);
    expect(iso).toBe(100);
    expect(iso).not.toBe(dpdp);
  });
});

describe("crosswalk scales to a third framework (framework C)", () => {
  // One answer set must score three frameworks with distinct percentages,
  // driven by intentionally-different control coverage per framework.
  const controls = [
    ctrl({
      id: "sec",
      riskWeight: 4,
      frameworkIds: ["dpdp", "fwB", "fwC"],
    }),
    ctrl({ id: "priv", riskWeight: 3, frameworkIds: ["dpdp", "fwB"] }), // not in framework C
    ctrl({ id: "nominee", riskWeight: 3, frameworkIds: ["dpdp"] }), // DPDP only
  ];
  const items: EngineItem[] = [
    { controlId: "sec", status: "implemented", applicable: true },
    { controlId: "priv", status: "not_implemented", applicable: true },
    { controlId: "nominee", status: "not_implemented", applicable: true },
  ];

  it("produces three distinct per-framework scores", () => {
    const r = scoreAssessment(controls, items, ["dpdp", "fwB", "fwC"]);
    const score = (f: string) =>
      r.perFramework.find((x) => x.frameworkId === f)?.score;
    // Framework C sees only 'sec' (implemented) → 100.
    expect(score("fwC")).toBe(100);
    // Framework B sees sec(100,w4) + priv(0,w3) → 57.
    expect(score("fwB")).toBe(57);
    // DPDP sees sec(100,w4) + priv(0,w3) + nominee(0,w3) → 40.
    expect(score("dpdp")).toBe(40);
    expect(new Set([score("dpdp"), score("fwB"), score("fwC")]).size).toBe(3);
  });
});

describe("computeBlocked", () => {
  const controls = [
    ctrl({ id: "p", code: "P" }),
    ctrl({ id: "d", code: "D", dependsOn: ["P"] }),
    ctrl({ id: "x", code: "X", dependsOn: ["UNKNOWN"] }),
  ];
  it("blocks a dependent when its prerequisite is unmet", () => {
    const items: EngineItem[] = [
      { controlId: "p", status: "not_implemented", applicable: true },
    ];
    const m = computeBlocked(controls, items);
    expect(m.get("d")?.blocked).toBe(true);
    expect(m.get("d")?.blockedBy).toEqual(["P"]);
  });
  it("unblocks a dependent once its prerequisite is met", () => {
    const items: EngineItem[] = [
      { controlId: "p", status: "implemented", applicable: true },
    ];
    expect(computeBlocked(controls, items).get("d")?.blocked).toBe(false);
  });
  it("does not block on an unknown prerequisite code", () => {
    expect(computeBlocked(controls, []).get("x")?.blocked).toBe(false);
  });
});

describe("estimate", () => {
  it("low effort for high readiness with few high-priority gaps", () => {
    const e = estimate({
      readinessScore: 85,
      openGaps: 1,
      highPriorityGaps: 1,
    });
    expect(e.effort).toBe("low");
    expect(e.budgetBand).toBe("₹1L–₹3L");
    expect(e.estimatedDays).toBeGreaterThanOrEqual(30);
  });
  it("medium effort for mid readiness", () => {
    expect(
      estimate({ readinessScore: 55, openGaps: 8, highPriorityGaps: 4 }).effort,
    ).toBe("med");
  });
  it("high effort for low readiness and clamps days to 180", () => {
    const e = estimate({
      readinessScore: 5,
      openGaps: 200,
      highPriorityGaps: 50,
    });
    expect(e.effort).toBe("high");
    expect(e.estimatedDays).toBe(180);
  });
});

describe("buildActionPlan", () => {
  const controls = [
    ctrl({
      id: "sec",
      code: "UC-SEC-01",
      title: "Security",
      riskWeight: 5,
      owner: "CISO",
    }),
    ctrl({
      id: "con",
      code: "UC-CON-01",
      title: "Consent",
      riskWeight: 4,
      dependsOn: ["UC-GOV-01"],
    }),
    ctrl({ id: "gov", code: "UC-GOV-01", title: "Notice", riskWeight: 3 }),
    ctrl({ id: "ok", code: "UC-OK", title: "Done", riskWeight: 2 }),
  ];
  const items: EngineItem[] = [
    { controlId: "sec", status: "not_implemented", applicable: true },
    { controlId: "con", status: "partial", applicable: true },
    { controlId: "gov", status: "not_implemented", applicable: true },
    { controlId: "ok", status: "implemented", applicable: true },
  ];
  it("includes only controls with open gaps, prioritised", () => {
    const blocked = computeBlocked(controls, items);
    const plan = buildActionPlan(controls, items, blocked);
    expect(plan.map((p) => p.controlCode)).not.toContain("UC-OK");
    // sec is critical (riskWeight 5, all not implemented → already critical)
    expect(plan[0].controlCode).toBe("UC-SEC-01");
    expect(plan[0].priority).toBe("critical");
    expect(plan[0].dueInDays).toBe(30);
    // con depends on gov which is not implemented → blocked
    const con = plan.find((p) => p.controlCode === "UC-CON-01");
    expect(con?.blocked).toBe(true);
  });
  it("bumps priority when a high-risk control is fully not implemented", () => {
    const plan = buildActionPlan(controls, items, new Map());
    // gov: riskWeight 3 → med, fully not implemented but <4 so no bump
    expect(plan.find((p) => p.controlCode === "UC-GOV-01")?.priority).toBe(
      "med",
    );
  });
});

describe("highPriorityGapCount", () => {
  it("counts distinct high-risk controls with open items", () => {
    const controls = [
      ctrl({ id: "a", riskWeight: 5 }),
      ctrl({ id: "b", riskWeight: 4 }),
      ctrl({ id: "c", riskWeight: 2 }),
    ];
    const items: EngineItem[] = [
      { controlId: "a", status: "not_implemented", applicable: true },
      { controlId: "a", status: "partial", applicable: true },
      { controlId: "b", status: "implemented", applicable: true },
      { controlId: "c", status: "not_implemented", applicable: true },
    ];
    expect(highPriorityGapCount(controls, items)).toBe(1); // only "a"
  });
});
