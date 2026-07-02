import { describe, it, expect } from "vitest";
import {
  certificationPlanFallback,
  type CertPlanInput,
  type PlanGate,
} from "./cert-plan";

const gate = (key: string, status: "pass" | "fail"): PlanGate => ({
  key,
  label: `${key} gate`,
  status,
  fixHref: `/iso/${key}`,
  fixLabel: `Fix ${key}`,
});

const base = (over: Partial<CertPlanInput> = {}): CertPlanInput => ({
  readinessOverall: 55,
  readinessBand: "On track",
  certStage: "preparation",
  certified: false,
  forecast: { certDays: 180, stage1Days: 45, stage2Days: 90 },
  stage1: {
    ready: false,
    passed: 1,
    total: 3,
    items: [gate("scope", "pass"), gate("risk", "fail"), gate("soa", "fail")],
  },
  stage2: {
    ready: false,
    passed: 0,
    total: 2,
    items: [gate("evidence", "fail"), gate("monitoring", "fail")],
  },
  certBody: null,
  nextAuditDate: null,
  ...over,
});

describe("certificationPlanFallback", () => {
  it("returns the four phases in fixed order", () => {
    const plan = certificationPlanFallback(base());
    expect(plan.phases.map((p) => p.key)).toEqual([
      "stage1",
      "stage2",
      "audit",
      "surveillance",
    ]);
  });

  it("lists only the failing gates as Stage 1/2 actions, each deep-linked", () => {
    const plan = certificationPlanFallback(base());
    const s1 = plan.phases.find((p) => p.key === "stage1")!;
    expect(s1.actions.map((a) => a.label)).toEqual(["risk gate", "soa gate"]);
    expect(s1.actions.every((a) => a.fixHref.startsWith("/iso/"))).toBe(true);
    const s2 = plan.phases.find((p) => p.key === "stage2")!;
    expect(s2.actions).toHaveLength(2);
  });

  it("marks Stage 1 current while documentation gates are open", () => {
    const plan = certificationPlanFallback(base());
    expect(plan.phases.find((p) => p.key === "stage1")!.status).toBe("current");
    expect(plan.phases.find((p) => p.key === "stage2")!.status).toBe(
      "upcoming",
    );
    expect(plan.currentPhaseKey).toBe("stage1");
  });

  it("advances current to Stage 2 once Stage 1 is ready", () => {
    const plan = certificationPlanFallback(
      base({
        stage1: {
          ready: true,
          passed: 3,
          total: 3,
          items: [gate("scope", "pass")],
        },
      }),
    );
    expect(plan.phases.find((p) => p.key === "stage1")!.status).toBe("done");
    expect(plan.phases.find((p) => p.key === "stage2")!.status).toBe("current");
    expect(plan.currentPhaseKey).toBe("stage2");
  });

  it("moves to the audit phase when both stages are ready, and prompts for a body", () => {
    const plan = certificationPlanFallback(
      base({
        stage1: { ready: true, passed: 3, total: 3, items: [] },
        stage2: { ready: true, passed: 2, total: 2, items: [] },
      }),
    );
    const audit = plan.phases.find((p) => p.key === "audit")!;
    expect(audit.status).toBe("current");
    expect(audit.actions.some((a) => /certification body/i.test(a.label))).toBe(
      true,
    );
  });

  it("omits the 'select a body' action once a certification body is recorded", () => {
    const plan = certificationPlanFallback(
      base({
        stage1: { ready: true, passed: 3, total: 3, items: [] },
        stage2: { ready: true, passed: 2, total: 2, items: [] },
        certBody: "BSI",
      }),
    );
    const audit = plan.phases.find((p) => p.key === "audit")!;
    expect(
      audit.actions.some((a) => /select an accredited/i.test(a.label)),
    ).toBe(false);
  });

  it("when certified: all build phases done, surveillance current, no audit actions", () => {
    const plan = certificationPlanFallback(
      base({ certified: true, certStage: "certified", readinessOverall: 96 }),
    );
    expect(plan.currentPhaseKey).toBe("surveillance");
    expect(plan.phases.find((p) => p.key === "stage1")!.status).toBe("done");
    expect(plan.phases.find((p) => p.key === "stage2")!.status).toBe("done");
    expect(plan.phases.find((p) => p.key === "audit")!.status).toBe("done");
    expect(plan.phases.find((p) => p.key === "audit")!.actions).toHaveLength(0);
    expect(plan.summary.toLowerCase()).toContain("certified");
  });

  it("grounds the summary in the forecast and gate counts", () => {
    const plan = certificationPlanFallback(base());
    expect(plan.totalDays).toBe(180);
    expect(plan.summary).toContain("180");
    // 2 Stage 1 + 2 Stage 2 failing gates referenced in the priority line.
    expect(plan.summary).toMatch(/close 2 Stage 1 and 2 Stage 2/i);
  });
});
