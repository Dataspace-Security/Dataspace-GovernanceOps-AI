import { describe, it, expect } from "vitest";
import {
  SEBI_OBLIGATIONS,
  cadenceIntervalDays,
  computeNextDue,
  dueStatus,
  summarizeObligations,
  obligationAppliesTo,
  scopeObligations,
  cadenceForCategory,
  getObligationDef,
  overdueObligations,
} from "./obligations";
import type { SebiReCategory } from "./profile";

const NOW = new Date("2026-06-10T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

describe("SEBI obligation register", () => {
  it("has unique keys and valid standard refs", () => {
    const keys = SEBI_OBLIGATIONS.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const o of SEBI_OBLIGATIONS) {
      expect(o.standardCodes.length).toBeGreaterThan(0);
      expect(o.clause.length).toBeGreaterThan(0);
    }
  });

  it("maps cadence to interval days", () => {
    expect(cadenceIntervalDays("quarterly")).toBe(91);
    expect(cadenceIntervalDays("half_yearly")).toBe(182);
    expect(cadenceIntervalDays("annual")).toBe(365);
    expect(cadenceIntervalDays("continuous")).toBeNull();
    expect(cadenceIntervalDays("event_driven")).toBeNull();
  });

  it("computes next due from last completion", () => {
    const last = new Date("2026-01-01T00:00:00Z");
    const next = computeNextDue("quarterly", last);
    expect(next?.toISOString().slice(0, 10)).toBe("2026-04-02"); // +91d
    expect(computeNextDue("continuous", last)).toBeNull();
    expect(computeNextDue("annual", null)).toBeNull();
  });

  it("classifies due status across the lifecycle", () => {
    expect(dueStatus("continuous", null, NOW)).toBe("ongoing");
    expect(dueStatus("event_driven", null, NOW)).toBe("event");
    expect(dueStatus("per_release", null, NOW)).toBe("event");
    expect(dueStatus("annual", null, NOW)).toBe("not_started");
    // completed 400 days ago, annual → overdue
    expect(dueStatus("annual", daysAgo(400), NOW)).toBe("overdue");
    // quarterly completed 75 days ago → due within 30d window (91-75=16)
    expect(dueStatus("quarterly", daysAgo(75), NOW)).toBe("due_soon");
    // quarterly completed 10 days ago → ok
    expect(dueStatus("quarterly", daysAgo(10), NOW)).toBe("ok");
  });

  it("scopes obligations to the RE category via the official exemption matrix (#282)", () => {
    const ALL: SebiReCategory[] = [
      "mii",
      "qualified",
      "mid_size",
      "small_size",
      "self_certification",
    ];

    // MII / Qualified carry every obligation (no exemptions).
    for (const cat of ["mii", "qualified"] as const) {
      expect(scopeObligations(cat).length).toBe(SEBI_OBLIGATIONS.length);
    }

    // Scope shrinks (or holds) monotonically as the category gets smaller.
    const counts = ALL.map((c) => scopeObligations(c).length);
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeLessThanOrEqual(counts[i - 1]);
    }

    // Red teaming & CART (DE.DP.S4) and threat hunting (DE.DP.S5) fall away for
    // the smaller categories the matrix exempts.
    for (const key of ["red_teaming", "cart", "threat_hunting"] as const) {
      const def = getObligationDef(key)!;
      expect(obligationAppliesTo(def, "mii")).toBe(true);
      expect(obligationAppliesTo(def, "qualified")).toBe(true);
      expect(obligationAppliesTo(def, "mid_size")).toBe(false);
      expect(obligationAppliesTo(def, "small_size")).toBe(false);
      expect(obligationAppliesTo(def, "self_certification")).toBe(false);
    }

    // CCI applies only to MIIs and Qualified REs (GV.OV.S4).
    const cci = getObligationDef("cci_self_assessment")!;
    expect(obligationAppliesTo(cci, "qualified")).toBe(true);
    expect(obligationAppliesTo(cci, "mid_size")).toBe(false);

    // The MD/CEO compliance declaration is every RE's duty — for
    // self-certification REs it *is* the compliance route — so it carries an
    // explicit category scope rather than deriving from PR.IP.S14.
    const declaration = getObligationDef("mdceo_declaration")!;
    expect(declaration.standardCodes).toEqual(["PR.IP.S14"]);
    expect(obligationAppliesTo(declaration, "small_size")).toBe(true);
    expect(obligationAppliesTo(declaration, "self_certification")).toBe(true);

    // The third-party cyber audit (PR.IP.S14) is exactly what self-cert REs
    // are exempt from; every other category keeps it, MIIs and Qualified REs
    // on a half-yearly cadence (Table 21).
    const audit = getObligationDef("cyber_audit")!;
    expect(obligationAppliesTo(audit, "small_size")).toBe(true);
    expect(obligationAppliesTo(audit, "self_certification")).toBe(false);
    expect(cadenceForCategory(audit, "mii")).toBe("half_yearly");
    expect(cadenceForCategory(audit, "mid_size")).toBe("annual");

    // Periodic VAPT applies to everyone (DE.CM.S5), twice a year for
    // MIIs / Qualified REs.
    const vapt = getObligationDef("vapt_periodic")!;
    for (const cat of ALL) expect(obligationAppliesTo(vapt, cat)).toBe(true);
    expect(cadenceForCategory(vapt, "qualified")).toBe("half_yearly");
    expect(cadenceForCategory(vapt, "small_size")).toBe("annual");

    // CERT-In incident reporting (RS.MA.S1 / RS.CO.S3) is a baseline duty for
    // every category.
    const certIn = getObligationDef("cert_in_incident_report")!;
    for (const cat of ALL) expect(obligationAppliesTo(certIn, cat)).toBe(true);
  });

  it("applies per-category cadence overrides (#283)", () => {
    const cci = getObligationDef("cci_self_assessment")!;
    // MIIs: half-yearly third-party; Qualified REs: yearly self-assessment.
    expect(cadenceForCategory(cci, "mii")).toBe("half_yearly");
    expect(cadenceForCategory(cci, "qualified")).toBe("annual");

    const soc = getObligationDef("soc_functional_efficacy")!;
    // MIIs/Qualified half-yearly; remaining REs yearly.
    expect(cadenceForCategory(soc, "mii")).toBe("half_yearly");
    expect(cadenceForCategory(soc, "qualified")).toBe("half_yearly");
    expect(cadenceForCategory(soc, "mid_size")).toBe("annual");
    expect(cadenceForCategory(soc, "small_size")).toBe("annual");

    // Obligations without overrides keep their default cadence in every category.
    const quarterly = getObligationDef("quarterly_threat_intel")!;
    expect(cadenceForCategory(quarterly, "mii")).toBe("quarterly");
    expect(cadenceForCategory(quarterly, "small_size")).toBe("quarterly");
  });

  it("flags only lapsed (overdue) obligations for escalation (#284)", () => {
    const records = [
      // annual policy review completed 400d ago → overdue
      { obligationKey: "policy_review", lastCompletedAt: daysAgo(400) },
      // quarterly threat intel completed 5d ago → on track, not escalated
      { obligationKey: "quarterly_threat_intel", lastCompletedAt: daysAgo(5) },
    ];
    const overdue = overdueObligations(records, "mii", NOW);
    const keys = overdue.map((o) => o.key);
    expect(keys).toContain("policy_review");
    expect(keys).not.toContain("quarterly_threat_intel");
    // Each carries the lapsed due date.
    const pr = overdue.find((o) => o.key === "policy_review")!;
    expect(pr.dueAt.getTime()).toBeLessThan(NOW.getTime());
  });

  it("never escalates an obligation out of scope for the category (#284)", () => {
    // red_teaming (DE.DP.S4) is not applicable to small-size REs — even with a
    // lapsed record it must not surface for that category.
    const records = [
      { obligationKey: "red_teaming", lastCompletedAt: daysAgo(400) },
    ];
    expect(overdueObligations(records, "mii", NOW).map((o) => o.key)).toContain(
      "red_teaming",
    );
    expect(overdueObligations(records, "small_size", NOW)).toEqual([]);
  });

  it("summarizes a register roll-up", () => {
    const rows = [
      { cadence: "annual" as const, lastCompletedAt: daysAgo(400) }, // overdue
      { cadence: "quarterly" as const, lastCompletedAt: daysAgo(75) }, // due_soon
      { cadence: "annual" as const, lastCompletedAt: null }, // not_started
      { cadence: "quarterly" as const, lastCompletedAt: daysAgo(5) }, // ok
      { cadence: "continuous" as const, lastCompletedAt: null }, // ongoing
      { cadence: "event_driven" as const, lastCompletedAt: null }, // event
    ];
    const s = summarizeObligations(rows, NOW);
    expect(s).toMatchObject({
      total: 6,
      overdue: 1,
      dueSoon: 1,
      notStarted: 1,
      ok: 1,
      ongoing: 1,
      event: 1,
    });
  });
});
