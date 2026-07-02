import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { encryptSecret, decryptSecret, isEncrypted } from "./crypto";

describe("crypto with a key", () => {
  const prev = process.env.APP_ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.APP_ENCRYPTION_KEY = "test-key-do-not-use-in-prod";
  });
  afterAll(() => {
    process.env.APP_ENCRYPTION_KEY = prev;
  });

  it("round-trips a secret", () => {
    const token = "ya29.super-secret-oauth-token";
    const enc = encryptSecret(token);
    expect(enc).not.toBe(token);
    expect(isEncrypted(enc)).toBe(true);
    expect(decryptSecret(enc)).toBe(token);
  });

  it("produces a different ciphertext each time (random IV)", () => {
    expect(encryptSecret("x")).not.toBe(encryptSecret("x"));
  });

  it("detects tampering (GCM auth)", () => {
    const enc = encryptSecret("payload");
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "B" : "A");
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("passes through a non-encrypted value unchanged", () => {
    expect(decryptSecret("plain-legacy-value")).toBe("plain-legacy-value");
  });
});

describe("crypto with no key (dev passthrough)", () => {
  const prev = process.env.APP_ENCRYPTION_KEY;
  beforeAll(() => {
    delete process.env.APP_ENCRYPTION_KEY;
  });
  afterAll(() => {
    if (prev !== undefined) process.env.APP_ENCRYPTION_KEY = prev;
  });

  it("encrypt is a no-op without a key", () => {
    expect(encryptSecret("hello")).toBe("hello");
    expect(isEncrypted("hello")).toBe(false);
  });
});
