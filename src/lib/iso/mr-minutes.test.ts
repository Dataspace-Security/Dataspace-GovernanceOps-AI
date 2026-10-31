import { describe, it, expect } from "vitest";
import {
  mrMinutesFallback,
  mrMinutesSummary,
  type MrMinutesInput,
  type MrMinutesItem,
} from "./mr-minutes";

const item = (
  kind: string,
  status = "open",
  extra: Partial<MrMinutesItem> = {},
): MrMinutesItem => ({
  kind,
  text: "x",
  ownerRole: null,
  dueDate: null,
  status,
  ...extra,
});

// 7 of 10 inputs covered; interested_party_changes, risk_status + improvement not.
const inputs: Record<string, boolean> = {
  prior_actions: true,
  external_internal: true,
  nonconformities: true,
  monitoring: true,
  audit_results: true,
  objectives: true,
  interested_parties: true,
};

const base: MrMinutesInput = {
  orgName: "Acme Corp",
  heldOn: "2026-06-01",
  attendees: "CEO, CISO, ISMS Manager",
  inputs,
  items: [
    item("decision", "open", { text: "Approve revised risk appetite." }),
    item("action", "open", {
      text: "Close A.8.8 patch gap.",
      ownerRole: "IT",
      dueDate: "2026-07-01",
    }),
    item("action", "done", { text: "Update awareness training." }),
  ],
};

describe("mrMinutesSummary", () => {
  it("counts decisions, actions and input coverage", () => {
    const s = mrMinutesSummary(base.items, base.inputs);
    expect(s).toMatchObject({
      decisions: 1,
      actions: 2,
      openActions: 1,
      doneActions: 1,
      inputsCovered: 7,
      inputsTotal: 10,
      inputsCoveredPct: 70, // round(7/10*100)
    });
  });

  it("empty → zeros", () => {
    expect(mrMinutesSummary([], {})).toMatchObject({
      decisions: 0,
      actions: 0,
      inputsCovered: 0,
      inputsCoveredPct: 0,
    });
  });
});

describe("mrMinutesFallback", () => {
  it("builds clause-ordered minutes grounded in the inputs", () => {
    const m = mrMinutesFallback(base);
    expect(m.title).toBe("Management review minutes — 2026-06-01");
    expect(m.sections.map((s) => s.key)).toEqual([
      "meeting",
      "inputs",
      "outputs",
      "conclusion",
    ]);
    const byKey = Object.fromEntries(m.sections.map((s) => [s.key, s.body]));
    expect(byKey.meeting).toContain("CISO");
    expect(byKey.inputs).toContain("7 of 10");
    expect(byKey.inputs).toContain("Not reviewed");
    expect(byKey.outputs).toContain("1 decision(s) and 2 action(s)");
    // incomplete inputs → "not reviewed" conclusion branch
    expect(byKey.conclusion).toContain("must be covered at the next");
    expect(m.inputsConsidered).toHaveLength(10);
    expect(m.decisions).toHaveLength(1);
    expect(m.actions).toHaveLength(2);
  });

  it("all inputs covered + no open actions → clean conclusion", () => {
    const allInputs: Record<string, boolean> = {};
    for (const k of [
      "prior_actions",
      "external_internal",
      "nonconformities",
      "monitoring",
      "audit_results",
      "objectives",
      "interested_parties",
      "interested_party_changes",
      "risk_status",
      "improvement",
    ])
      allInputs[k] = true;
    const m = mrMinutesFallback({
      ...base,
      inputs: allInputs,
      items: [item("decision"), item("action", "done")],
    });
    expect(m.sections.find((s) => s.key === "conclusion")!.body).toContain(
      "remains suitable, adequate and effective. No outstanding actions",
    );
  });

  it("degrades gracefully with no date / attendees / items", () => {
    const m = mrMinutesFallback({
      orgName: "",
      heldOn: null,
      attendees: "",
      inputs: {},
      items: [],
    });
    expect(m.title).toBe("Management review minutes");
    const byKey = Object.fromEntries(m.sections.map((s) => [s.key, s.body]));
    expect(byKey.meeting).toContain("not recorded");
    expect(byKey.inputs).toContain("0 of 10");
  });
});
