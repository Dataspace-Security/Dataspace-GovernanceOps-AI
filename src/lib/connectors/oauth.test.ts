import { describe, it, expect } from "vitest";
import {
  providerCredsConfigured,
  buildAuthUrl,
  encodeState,
  decodeState,
  refreshAccessToken,
} from "./oauth";

describe("encodeState / decodeState", () => {
  it("round-trips org + provider", () => {
    const s = encodeState("org-1", "jira");
    expect(decodeState(s)).toEqual({ orgId: "org-1", provider: "jira" });
  });

  it("rejects a tampered state", () => {
    const s = encodeState("org-1", "jira");
    const tampered = s.slice(0, -2) + (s.endsWith("A") ? "B" : "A");
    expect(decodeState(tampered)).toBeNull();
  });

  it("rejects malformed state", () => {
    expect(decodeState("garbage")).toBeNull();
  });

  it("rejects a signature of the wrong length without throwing", () => {
    // Constant-time compare must length-guard, else timingSafeEqual throws.
    const s = encodeState("org-1", "jira");
    const [payload] = s.split(".");
    expect(decodeState(`${payload}.deadbeef`)).toBeNull();
    expect(decodeState(`${payload}.`)).toBeNull();
  });
});

describe("providerCredsConfigured (resolved creds)", () => {
  it("is false without credentials", () => {
    expect(providerCredsConfigured("m365", {})).toBe(false);
    expect(providerCredsConfigured("aws", {})).toBe(false);
  });

  it("is true once OAuth client id + secret are present", () => {
    expect(
      providerCredsConfigured("m365", {
        clientId: "id",
        clientSecret: "secret",
      }),
    ).toBe(true);
  });

  it("detects AWS access keys (non-OAuth)", () => {
    expect(
      providerCredsConfigured("aws", {
        accessKeyId: "AKIA",
        secretAccessKey: "sk",
      }),
    ).toBe(true);
  });

  it("ServiceNow needs an instance to resolve its endpoint", () => {
    expect(
      providerCredsConfigured("servicenow", {
        clientId: "i",
        clientSecret: "s",
      }),
    ).toBe(false);
    expect(
      providerCredsConfigured("servicenow", {
        clientId: "i",
        clientSecret: "s",
        instance: "acme",
      }),
    ).toBe(true);
  });

  it("is false for an unknown provider", () => {
    expect(providerCredsConfigured("nope", {})).toBe(false);
  });
});

describe("refreshAccessToken (guards)", () => {
  it("returns null without resolvable creds (no network call)", async () => {
    await expect(refreshAccessToken("m365", "rt", {})).resolves.toBeNull();
  });

  it("returns null for an unknown provider", async () => {
    await expect(
      refreshAccessToken("nope", "rt", { clientId: "a", clientSecret: "b" }),
    ).resolves.toBeNull();
  });
});

describe("buildAuthUrl (resolved creds)", () => {
  it("returns null when creds are not configured", () => {
    expect(buildAuthUrl("google", "https://app/cb", "st", {})).toBeNull();
  });

  it("builds a consent URL with the key params when configured", () => {
    const url = buildAuthUrl("google", "https://app/cb", "st8", {
      clientId: "gid",
      clientSecret: "gsecret",
    });
    expect(url).toContain("accounts.google.com");
    expect(url).toContain("client_id=gid");
    expect(url).toContain("redirect_uri=https%3A%2F%2Fapp%2Fcb");
    expect(url).toContain("state=st8");
    expect(url).toContain("access_type=offline");
  });

  it("uses the per-org tenant for Microsoft", () => {
    const url = buildAuthUrl("m365", "https://app/cb", "s", {
      clientId: "id",
      clientSecret: "sec",
      tenant: "contoso",
    });
    expect(url).toContain("login.microsoftonline.com/contoso/");
  });
});
