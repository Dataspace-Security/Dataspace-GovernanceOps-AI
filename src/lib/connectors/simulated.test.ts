import { describe, it, expect } from "vitest";
import {
  chooseEvidenceSource,
  simulatedEvidenceAllowed,
  type EvidenceDraft,
} from "./simulated";

/**
 * API-14 (docs/review/2026-11-22): connector sync wrote synthesised "mock"
 * evidence into real assessments and raised readiness scores in production.
 * These tests pin the hardened source-resolution rule: simulated evidence is
 * available only when explicitly enabled for a non-production build, and a
 * failed live pull otherwise means "no source" (record an error, write
 * nothing) instead of a silent fallback.
 */
const MOCK: EvidenceDraft[] = [
  { label: "Entra ID MFA policy export", categoryHint: "security" },
];
const LIVE: EvidenceDraft[] = [
  { label: "Real audit log", categoryHint: "security" },
];
const DRAFTS: EvidenceDraft[] = [
  { label: "Uploaded CSV", categoryHint: "data" },
];

describe("simulatedEvidenceAllowed", () => {
  it("is hard-disabled in production, even with CONNECTOR_MOCK=1", () => {
    expect(
      simulatedEvidenceAllowed({ NODE_ENV: "production", CONNECTOR_MOCK: "1" }),
    ).toBe(false);
  });

  it("is off by default outside production", () => {
    expect(simulatedEvidenceAllowed({ NODE_ENV: "development" })).toBe(false);
  });

  it("is on only with an explicit opt-in in non-production builds", () => {
    expect(
      simulatedEvidenceAllowed({ NODE_ENV: "development", CONNECTOR_MOCK: "1" }),
    ).toBe(true);
  });
});

describe("chooseEvidenceSource", () => {
  it("always honours explicit manual drafts (even when live also succeeded)", () => {
    expect(
      chooseEvidenceSource({
        drafts: DRAFTS,
        live: LIVE,
        providerMockEvidence: MOCK,
        simulatedAllowed: true,
      }),
    ).toEqual({ kind: "drafts", drafts: DRAFTS, simulated: false });
  });

  it("uses a successful live pull over simulated evidence", () => {
    expect(
      chooseEvidenceSource({
        drafts: undefined,
        live: LIVE,
        providerMockEvidence: MOCK,
        simulatedAllowed: true,
      }),
    ).toEqual({ kind: "live", drafts: LIVE, simulated: false });
  });

  it("treats an empty live result as a real (zero-row) success, not a fallback", () => {
    expect(
      chooseEvidenceSource({
        drafts: undefined,
        live: [],
        providerMockEvidence: MOCK,
        simulatedAllowed: true,
      }),
    ).toEqual({ kind: "live", drafts: [], simulated: false });
  });

  it("falls back to simulated evidence only when explicitly allowed", () => {
    const on = chooseEvidenceSource({
      drafts: undefined,
      live: null,
      providerMockEvidence: MOCK,
      simulatedAllowed: true,
    });
    expect(on).toEqual({ kind: "simulated", drafts: MOCK, simulated: true });

    // The API-14 exploit: production (or no opt-in) must NOT fall back.
    const off = chooseEvidenceSource({
      drafts: undefined,
      live: null,
      providerMockEvidence: MOCK,
      simulatedAllowed: false,
    });
    expect(off).toEqual({ kind: "unavailable" });
  });

  it("is unavailable even when simulation is allowed but the provider has no mock rows", () => {
    expect(
      chooseEvidenceSource({
        drafts: undefined,
        live: null,
        providerMockEvidence: [],
        simulatedAllowed: true,
      }),
    ).toEqual({ kind: "unavailable" });
  });
});
