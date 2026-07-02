import { describe, it, expect } from "vitest";
import {
  dpdpObligations,
  summarizeReadiness,
  type ReadinessInput,
} from "./dpdp-readiness";

const base: ReadinessInput = {
  noticePublished: true,
  consentConfigured: true,
  processorsTracked: true,
  dpaGaps: 0,
  retentionConfigured: true,
  breachOverdue: 0,
  dsrIntakeLive: true,
  dpoDesignated: true,
  grievanceOfficer: true,
  nominationOffered: true,
  processesChildren: false,
  childrensConfigured: false,
  likelySDF: false,
  sdfConfigured: false,
  crossBorder: false,
  crossBorderConfigured: false,
};

describe("dpdpObligations — universal duties", () => {
  it("returns 9 universal duties when no conditional triggers apply", () => {
    const obs = dpdpObligations(base);
    expect(obs).toHaveLength(9);
    expect(obs.every((o) => !o.conditional)).toBe(true);
  });

  it("all green when everything is configured", () => {
    const s = summarizeReadiness(dpdpObligations(base));
    expect(s.ok).toBe(9);
    expect(s.open).toBe(0);
  });

  it("flags an unset retention policy as a gap", () => {
    const obs = dpdpObligations({ ...base, retentionConfigured: false });
    const ret = obs.find((o) => o.key === "retention");
    expect(ret?.status).toBe("gap");
  });

  it("flags an undesignated DPO/grievance/nomination as not_configured", () => {
    const obs = dpdpObligations({
      ...base,
      dpoDesignated: false,
      grievanceOfficer: false,
      nominationOffered: false,
    });
    expect(obs.find((o) => o.key === "dpo")?.status).toBe("not_configured");
    expect(obs.find((o) => o.key === "grievance")?.status).toBe(
      "not_configured",
    );
    expect(obs.find((o) => o.key === "nomination")?.status).toBe(
      "not_configured",
    );
  });

  it("processor DPAs are OK when no processors are engaged", () => {
    const obs = dpdpObligations({
      ...base,
      processorsTracked: false,
      dpaGaps: 0,
    });
    expect(obs.find((o) => o.key === "processors")?.status).toBe("ok");
  });

  it("processor DPAs are a gap when processors exist with gaps", () => {
    const obs = dpdpObligations({
      ...base,
      processorsTracked: true,
      dpaGaps: 2,
    });
    expect(obs.find((o) => o.key === "processors")?.status).toBe("gap");
  });

  it("overdue breach notifications are a gap", () => {
    const obs = dpdpObligations({ ...base, breachOverdue: 1 });
    expect(obs.find((o) => o.key === "breach")?.status).toBe("gap");
  });
});

describe("dpdpObligations — conditional duties", () => {
  it("adds children's row only when processesChildren", () => {
    expect(dpdpObligations(base).some((o) => o.key === "children")).toBe(false);
    const obs = dpdpObligations({ ...base, processesChildren: true });
    expect(obs.find((o) => o.key === "children")?.conditional).toBe(true);
    expect(obs.find((o) => o.key === "children")?.status).toBe(
      "not_configured",
    );
  });

  it("adds SDF row only when likelySDF", () => {
    expect(dpdpObligations(base).some((o) => o.key === "sdf")).toBe(false);
    expect(
      dpdpObligations({ ...base, likelySDF: true }).some(
        (o) => o.key === "sdf",
      ),
    ).toBe(true);
  });

  it("adds cross-border row only when crossBorder, gap until mapped", () => {
    expect(dpdpObligations(base).some((o) => o.key === "crossborder")).toBe(
      false,
    );
    const obs = dpdpObligations({ ...base, crossBorder: true });
    expect(obs.find((o) => o.key === "crossborder")?.status).toBe("gap");
    const mapped = dpdpObligations({
      ...base,
      crossBorder: true,
      crossBorderConfigured: true,
    });
    expect(mapped.find((o) => o.key === "crossborder")?.status).toBe("ok");
  });

  it("counts all three conditional rows when all triggers apply", () => {
    const obs = dpdpObligations({
      ...base,
      processesChildren: true,
      likelySDF: true,
      crossBorder: true,
    });
    expect(obs.filter((o) => o.conditional)).toHaveLength(3);
    expect(obs).toHaveLength(12);
  });
});

describe("summarizeReadiness", () => {
  it("buckets ok / gaps / not_configured and sums open", () => {
    const s = summarizeReadiness(
      dpdpObligations({
        ...base,
        retentionConfigured: false, // gap
        dpoDesignated: false, // not_configured
      }),
    );
    expect(s.gaps).toBe(1);
    expect(s.notConfigured).toBe(1);
    expect(s.open).toBe(2);
    expect(s.ok).toBe(s.total - s.open);
  });
});
