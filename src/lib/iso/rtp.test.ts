import { describe, it, expect } from "vitest";
import { buildRtpRows, rtpSummary, type RtpRiskInput } from "./rtp";

const risks: RtpRiskInput[] = [
  // critical (25), mitigate, controlled, residual 4 (low), accepted
  {
    title: "Unpatched edge servers",
    asset: "VPN",
    likelihood: 5,
    impact: 5,
    treatment: "mitigate",
    controlCodes: ["A.8.8"],
    ownerRole: "CISO",
    status: "open",
    residualLikelihood: 2,
    residualImpact: 2,
    acceptedBy: "CISO",
    acceptedAt: new Date("2026-06-01T00:00:00.000Z"),
  },
  // critical (20), mitigate, NO control → untreated, no residual
  {
    title: "Phishing",
    asset: null,
    likelihood: 4,
    impact: 5,
    treatment: "mitigate",
    controlCodes: [],
    ownerRole: null,
    status: "open",
    residualLikelihood: null,
    residualImpact: null,
    acceptedBy: null,
    acceptedAt: null,
  },
  // medium (9), accept
  {
    title: "Legacy app",
    asset: null,
    likelihood: 3,
    impact: 3,
    treatment: "accept",
    controlCodes: [],
    ownerRole: null,
    status: "open",
    residualLikelihood: null,
    residualImpact: null,
    acceptedBy: null,
    acceptedAt: null,
  },
  // low (2), transfer, closed (not active)
  {
    title: "Vendor outage",
    asset: null,
    likelihood: 1,
    impact: 2,
    treatment: "transfer",
    controlCodes: [],
    ownerRole: null,
    status: "closed",
    residualLikelihood: 1,
    residualImpact: 1,
    acceptedBy: "CISO",
    acceptedAt: null,
  },
];

describe("iso/rtp rows", () => {
  it("maps scores + bands and serialises acceptedAt, worst inherent first", () => {
    const rows = buildRtpRows(risks);
    expect(rows.map((r) => r.inherentScore)).toEqual([25, 20, 9, 2]);
    const top = rows[0];
    expect(top.title).toBe("Unpatched edge servers");
    expect(top.inherentBand).toBe("critical");
    expect(top.residualScore).toBe(4);
    expect(top.residualBand).toBe("low");
    expect(top.acceptedAt).toBe("2026-06-01");
    // residual not recorded → null score + band
    const phishing = rows.find((r) => r.title === "Phishing")!;
    expect(phishing.residualScore).toBeNull();
    expect(phishing.residualBand).toBeNull();
  });
});

describe("iso/rtp summary", () => {
  it("counts treatments, control coverage and band distributions", () => {
    const s = rtpSummary(risks);
    expect(s.total).toBe(4);
    expect(s.byTreatment).toEqual({
      mitigate: 2,
      accept: 1,
      transfer: 1,
      avoid: 0,
    });
    expect(s.withControls).toBe(1);
    expect(s.untreatedMitigate).toBe(1);
    expect(s.inherentByBand).toEqual({
      low: 1,
      medium: 1,
      high: 0,
      critical: 2,
    });
    // both risks with a recorded residual land in "low" (scores 4 and 1) —
    // the band distribution covers every recorded residual, active or not.
    expect(s.residualByBand).toEqual({
      low: 2,
      medium: 0,
      high: 0,
      critical: 0,
    });
  });

  it("acceptance counts only active risks with a recorded, accepted residual", () => {
    const s = rtpSummary(risks);
    // active = open|treated → 3 (the closed transfer risk is excluded)
    expect(s.activeRisks).toBe(3);
    expect(s.residualRecorded).toBe(1);
    expect(s.residualAccepted).toBe(1);
    expect(s.acceptancePct).toBe(33);
  });
});
