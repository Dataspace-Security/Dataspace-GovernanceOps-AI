import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock("@/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

import { NextResponse } from "next/server";
import { GET } from "@/app/api/internal/session-role/route";

function mockSession(
  user:
    | { id: string; email: string; role: string; orgId: string | null }
    | undefined,
) {
  mockGetSession.mockResolvedValue(
    user
      ? {
          user: {
            ...user,
            emailVerified: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        }
      : undefined,
  );
}

function makeReq(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost:3000/api/internal/session-role", {
    headers: new Headers(headers),
  });
}

describe("GET /api/internal/session-role", () => {
  beforeEach(() => {
    mockGetSession.mockClear();
  });

  it("returns 200 with role when user is authenticated", async () => {
    mockSession({
      id: "u1",
      email: "a@test.com",
      role: "ADMIN",
      orgId: "org-1",
    });
    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ role: "ADMIN" });
  });

  it("returns 200 with MEMBER role", async () => {
    mockSession({ id: "u2", email: "m@test.com", role: "MEMBER", orgId: null });
    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ role: "MEMBER" });
  });

  it("returns 401 when session has no user", async () => {
    mockSession(undefined);
    const res = await GET(makeReq());
    expect(res.status).toBe(401);
    const text = await res.text();
    expect(text).toBe("null");
  });

  it("returns 401 when session user has no role", async () => {
    mockSession({ id: "u3", email: "x@test.com", role: "MEMBER", orgId: null });
    mockGetSession.mockResolvedValueOnce({
      user: { id: "u3", email: "x@test.com", orgId: null },
    });
    const res = await GET(makeReq());
    expect(res.status).toBe(401);
  });

  it("returns 401 on getSession exception", async () => {
    mockGetSession.mockRejectedValueOnce(new Error("DB error"));
    const res = await GET(makeReq());
    expect(res.status).toBe(401);
  });
});
