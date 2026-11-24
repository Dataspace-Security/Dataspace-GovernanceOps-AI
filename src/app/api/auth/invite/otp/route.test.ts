import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockFindUser, mockFindToken, mockIssueOtp, mockRateLimit } = vi.hoisted(
  () => ({
    mockFindUser: vi.fn(),
    mockFindToken: vi.fn(),
    mockIssueOtp: vi.fn(),
    mockRateLimit: vi.fn(),
  }),
);

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mockFindUser },
    verificationToken: { findUnique: mockFindToken },
  },
}));

vi.mock("@/lib/rateLimit", () => ({
  rateLimit: mockRateLimit,
  clientIp: () => "127.0.0.1",
}));

vi.mock("@/lib/otp", () => ({ issueOtp: mockIssueOtp }));

import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost:3000/api/auth/invite/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

/** A user row as the route selects it. */
function invitedUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "u1",
    passwordHash: "$2b$12$placeholder-hash",
    accounts: [],
    ...overrides,
  };
}

beforeEach(() => {
  mockFindUser.mockReset();
  mockFindToken.mockReset();
  mockIssueOtp.mockReset().mockResolvedValue(undefined);
  mockRateLimit.mockReset().mockReturnValue({ ok: true, retryAfter: 0 });
});

describe("POST /api/auth/invite/otp (AUTHZ-02)", () => {
  it("issues a code for an invited account when the invite token is valid", async () => {
    mockFindUser.mockResolvedValue(invitedUser());
    mockFindToken.mockResolvedValue({
      userId: "u1",
      expires: new Date(Date.now() + 3600_000),
    });

    const res = await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(res.status).toBe(200);
    expect(mockIssueOtp).toHaveBeenCalledWith("priya@acme.com", "u1");
  });

  it("does NOT issue a code without a valid invite token (the exploit)", async () => {
    mockFindUser.mockResolvedValue(invitedUser());
    mockFindToken.mockResolvedValue(null);

    const res = await post({ email: "priya@acme.com" });
    // Same unprobeable shape as before — but no code is issued.
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mockIssueOtp).not.toHaveBeenCalled();
  });

  it("rejects a token bound to a different account", async () => {
    mockFindUser.mockResolvedValue(invitedUser());
    mockFindToken.mockResolvedValue({
      userId: "someone-else",
      expires: new Date(Date.now() + 3600_000),
    });

    await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(mockIssueOtp).not.toHaveBeenCalled();
  });

  it("rejects an expired token", async () => {
    mockFindUser.mockResolvedValue(invitedUser());
    mockFindToken.mockResolvedValue({
      userId: "u1",
      expires: new Date(Date.now() - 1000),
    });

    await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(mockIssueOtp).not.toHaveBeenCalled();
  });

  it("does NOT issue for a non-invited account (no placeholder hash)", async () => {
    // OAuth-only / legacy account: no passwordHash → not "flagged as invited".
    mockFindUser.mockResolvedValue(invitedUser({ passwordHash: null }));

    await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(mockIssueOtp).not.toHaveBeenCalled();
  });

  it("does NOT issue for an account that already has a credential", async () => {
    mockFindUser.mockResolvedValue(
      invitedUser({ accounts: [{ password: "$2b$12$x" }] }),
    );

    await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(mockIssueOtp).not.toHaveBeenCalled();
  });

  it("honours the per-email rate limit", async () => {
    // First call = per-IP (ok), second call = per-email (over limit).
    mockRateLimit
      .mockReturnValueOnce({ ok: true, retryAfter: 0 })
      .mockReturnValueOnce({ ok: false, retryAfter: 42 });
    const res = await post({ email: "priya@acme.com", token: "ab".repeat(32) });
    expect(res.status).toBe(429);
    expect(mockIssueOtp).not.toHaveBeenCalled();
    expect(mockFindUser).not.toHaveBeenCalled();
  });
});
