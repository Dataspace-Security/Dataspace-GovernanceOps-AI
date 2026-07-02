import { describe, it, expect } from "vitest";
import {
  isShareActive,
  expiryFromNow,
  shareStatusLabel,
} from "./audit-pack-share";

const now = new Date("2026-06-09T12:00:00.000Z");

describe("isShareActive", () => {
  it("is inactive when null or disabled", () => {
    expect(isShareActive(null, now)).toBe(false);
    expect(isShareActive({ enabled: false, expiresAt: null }, now)).toBe(false);
  });
  it("is active when enabled with no expiry", () => {
    expect(isShareActive({ enabled: true, expiresAt: null }, now)).toBe(true);
  });
  it("respects a future vs past expiry", () => {
    expect(
      isShareActive(
        { enabled: true, expiresAt: new Date("2026-06-10T00:00:00Z") },
        now,
      ),
    ).toBe(true);
    expect(
      isShareActive(
        { enabled: true, expiresAt: new Date("2026-06-08T00:00:00Z") },
        now,
      ),
    ).toBe(false);
  });
});

describe("shareStatusLabel", () => {
  it("is disabled when not enabled (regardless of expiry)", () => {
    expect(shareStatusLabel({ enabled: false, expiresAt: null }, now)).toBe(
      "disabled",
    );
  });
  it("is expired when enabled but past expiry", () => {
    expect(
      shareStatusLabel(
        { enabled: true, expiresAt: new Date("2026-06-08T00:00:00Z") },
        now,
      ),
    ).toBe("expired");
  });
  it("is active when enabled and unexpired", () => {
    expect(shareStatusLabel({ enabled: true, expiresAt: null }, now)).toBe(
      "active",
    );
  });
});

describe("expiryFromNow", () => {
  it("adds whole days and clamps to at least one", () => {
    expect(expiryFromNow(30, now).toISOString()).toBe(
      "2026-07-09T12:00:00.000Z",
    );
    expect(expiryFromNow(0, now).toISOString()).toBe(
      "2026-06-10T12:00:00.000Z",
    );
  });
});
