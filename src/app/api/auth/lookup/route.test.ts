import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockFindUnique, mockRateLimit } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockRateLimit: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mockFindUnique } },
}));

vi.mock("@/lib/rateLimit", () => ({
  rateLimit: mockRateLimit,
  clientIp: () => "127.0.0.1",
}));

import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost:3000/api/auth/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  mockFindUnique.mockReset();
  mockRateLimit.mockReset().mockReturnValue({ ok: true, retryAfter: 0 });
});

describe("POST /api/auth/lookup", () => {
  it("returns 'new' for an unknown email", async () => {
    mockFindUnique.mockResolvedValue(null);
    const res = await post({ email: "Nobody@Example.com" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "new" });
    expect(mockFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "nobody@example.com" } }),
    );
  });

  it("returns 'password' when a credential account exists", async () => {
    mockFindUnique.mockResolvedValue({
      name: "Ravi",
      role: "ADMIN",
      emailVerified: true,
      passwordHash: "$2b$12$hash",
      org: { name: "Acme" },
      accounts: [{ providerId: "credential", password: "$2b$12$hash" }],
    });
    const res = await post({ email: "ravi@acme.com" });
    expect(await res.json()).toEqual({ status: "password", verified: true });
  });

  it("returns 'invited' for admin-created accounts that never set a password, without disclosing who/what (AUTHZ-12)", async () => {
    mockFindUnique.mockResolvedValue({
      name: "Priya",
      role: "ADMIN",
      emailVerified: true,
      passwordHash: "$2b$12$placeholder",
      org: { name: "Acme" },
      accounts: [],
    });
    const res = await post({ email: "priya@acme.com" });
    // AUTHZ-12: only the step indicator. The org name / role / user name must
    // NOT be revealed to anonymous callers — that was target-selection
    // data for the AUTHZ-02 invite-code brute force.
    expect(await res.json()).toEqual({
      status: "invited",
      verified: true,
    });
  });

  it("returns 'oauth' for accounts without any password", async () => {
    mockFindUnique.mockResolvedValue({
      name: "G",
      role: "MEMBER",
      emailVerified: true,
      passwordHash: null,
      org: null,
      accounts: [{ providerId: "google", password: null }],
    });
    const res = await post({ email: "ravi@acme.com" });
    expect(await res.json()).toEqual({ status: "oauth", verified: true });
  });

  it("returns 'new' for orphaned legacy rows with no credential and no OAuth account", async () => {
    mockFindUnique.mockResolvedValue({
      name: "Legacy",
      role: "ADMIN",
      emailVerified: false,
      passwordHash: null,
      org: { name: "Legacy Org" },
      accounts: [],
    });
    const res = await post({ email: "legacy@acme.com" });
    expect(await res.json()).toEqual({ status: "new" });
  });

  it("rejects malformed input with 422", async () => {
    expect((await post({ email: "nope" })).status).toBe(422);
    expect((await post("not json")).status).toBe(422);
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("honours the rate limit", async () => {
    mockRateLimit.mockReturnValue({ ok: false, retryAfter: 42 });
    const res = await post({ email: "ravi@acme.com" });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
  });

  it("hides database failures behind a generic 500", async () => {
    mockFindUnique.mockRejectedValue(new Error("db down"));
    const res = await post({ email: "ravi@acme.com" });
    expect(res.status).toBe(500);
    expect((await res.json()).error).not.toContain("db down");
  });
});
