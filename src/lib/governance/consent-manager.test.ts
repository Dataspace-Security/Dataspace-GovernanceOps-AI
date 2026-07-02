import { describe, it, expect } from "vitest";
import {
  signPayload,
  verifySignature,
  normalizeAction,
} from "./consent-manager";

const secret = "shared-secret";
const body = JSON.stringify({ action: "withdraw", subjectRef: "a@b.com" });

describe("verifySignature (fail-closed)", () => {
  it("accepts a correct signature (with or without sha256= prefix)", () => {
    const sig = signPayload(body, secret);
    expect(verifySignature(body, sig, secret)).toBe(true);
    expect(verifySignature(body, `sha256=${sig}`, secret)).toBe(true);
    expect(verifySignature(body, sig.toUpperCase(), secret)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const sig = signPayload(body, secret);
    expect(verifySignature(body + "x", sig, secret)).toBe(false);
  });

  it("rejects a wrong secret", () => {
    expect(verifySignature(body, signPayload(body, "other"), secret)).toBe(
      false,
    );
  });

  it("fails closed on missing secret / signature / non-hex", () => {
    const sig = signPayload(body, secret);
    expect(verifySignature(body, sig, null)).toBe(false);
    expect(verifySignature(body, null, secret)).toBe(false);
    expect(verifySignature(body, "not-hex!!", secret)).toBe(false);
    expect(verifySignature(body, "abcd", secret)).toBe(false); // wrong length
  });
});

describe("normalizeAction", () => {
  it("maps synonyms to the canonical set", () => {
    expect(normalizeAction("withdrawn")).toBe("withdraw");
    expect(normalizeAction("REVOKE")).toBe("withdraw");
    expect(normalizeAction("granted")).toBe("grant");
    expect(normalizeAction("consent")).toBe("grant");
    expect(normalizeAction("something")).toBe("other");
    expect(normalizeAction(undefined)).toBe("other");
  });
});
