import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetSession, mockCookieStore } = vi.hoisted(() => {
  const mockGetSession = vi.fn();
  const mockCookieStore = {
    toString: () => "better-auth.session_token=test-token",
  };
  return { mockGetSession, mockCookieStore };
});

vi.mock("@/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("__REDIRECT__");
  }),
}));

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "en"),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

import type { Role } from "@prisma/client";
import {
  getCurrentUser,
  requireUser,
  requireRole,
  requireRoleOrNull,
  ForbiddenError,
  UnauthenticatedError,
} from "@/lib/session";

function mockSession(
  user:
    { id: string; email: string; role: Role; orgId: string | null } | undefined,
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

// ── getCurrentUser ─────────────────────────────────────────────

describe("getCurrentUser", () => {
  beforeEach(() => {
    mockGetSession.mockClear();
  });

  it("returns a BetterAuthUser with all fields when session has a user", async () => {
    mockSession({
      id: "u1",
      email: "admin@test.com",
      role: "ADMIN",
      orgId: "org-1",
    });
    const user = await getCurrentUser();
    expect(user).not.toBeNull();
    expect(user!.id).toBe("u1");
    expect(user!.email).toBe("admin@test.com");
    expect(user!.role).toBe("ADMIN");
    expect(user!.orgId).toBe("org-1");
    expect(user!.locale).toBe("en");
  });

  it("defaults role to MEMBER when missing from session", async () => {
    mockSession({ id: "u2", email: "x@test.com", role: "MEMBER", orgId: null });
    const user = await getCurrentUser();
    expect(user!.role).toBe("MEMBER");
  });

  it("defaults orgId to null and locale to 'en' when missing", async () => {
    mockSession({ id: "u3", email: "x@test.com", role: "MEMBER", orgId: null });
    const user = await getCurrentUser();
    expect(user!.orgId).toBeNull();
    expect(user!.locale).toBe("en");
  });

  it("returns null when session is undefined", async () => {
    mockSession(undefined);
    const user = await getCurrentUser();
    expect(user).toBeNull();
  });
});

// ── requireUser ────────────────────────────────────────────────

describe("requireUser", () => {
  beforeEach(() => {
    mockGetSession.mockClear();
  });

  it("returns the user when authenticated", async () => {
    mockSession({
      id: "u1",
      email: "a@test.com",
      role: "MEMBER",
      orgId: "org-1",
    });
    const user = await requireUser();
    expect(user.email).toBe("a@test.com");
  });

  it("throws (redirects) when unauthenticated", async () => {
    mockSession(undefined);
    await expect(requireUser()).rejects.toThrow("__REDIRECT__");
  });
});

// ── requireRole ────────────────────────────────────────────────

describe("requireRole", () => {
  beforeEach(() => {
    mockGetSession.mockClear();
  });

  it("returns user when role meets the minimum", async () => {
    mockSession({
      id: "u1",
      email: "a@test.com",
      role: "ADMIN",
      orgId: "org-1",
    });
    const user = await requireRole("MEMBER");
    expect(user.role).toBe("ADMIN");
  });

  it("throws ForbiddenError when role is below minimum", async () => {
    mockSession({
      id: "u1",
      email: "m@test.com",
      role: "MEMBER",
      orgId: "org-1",
    });
    await expect(requireRole("ADMIN")).rejects.toThrow(ForbiddenError);
  });

  it("allows SUPER_ADMIN for any minimum role", async () => {
    mockSession({
      id: "u1",
      email: "sa@test.com",
      role: "SUPER_ADMIN",
      orgId: null,
    });
    const user = await requireRole("ADMIN");
    expect(user.role).toBe("SUPER_ADMIN");
  });
});

// ── requireRoleOrNull ──────────────────────────────────────────

describe("requireRoleOrNull", () => {
  beforeEach(() => {
    mockGetSession.mockClear();
  });

  it("returns user when role meets minimum", async () => {
    mockSession({
      id: "u1",
      email: "a@test.com",
      role: "ADMIN",
      orgId: "org-1",
    });
    const result = await requireRoleOrNull("MEMBER");
    expect(result!.role).toBe("ADMIN");
  });

  it("returns null when role is below minimum (no error thrown)", async () => {
    mockSession({
      id: "u1",
      email: "m@test.com",
      role: "MEMBER",
      orgId: "org-1",
    });
    const result = await requireRoleOrNull("ADMIN");
    expect(result).toBeNull();
  });

  it("returns null when unauthenticated", async () => {
    mockSession(undefined);
    const result = await requireRoleOrNull("MEMBER");
    expect(result).toBeNull();
  });
});

// ── Error types ────────────────────────────────────────────────

describe("ForbiddenError / UnauthenticatedError", () => {
  it("ForbiddenError carries correct name and message", () => {
    const err = new ForbiddenError();
    expect(err.name).toBe("ForbiddenError");
    expect(err.message).toBe("Forbidden");
  });

  it("UnauthenticatedError carries correct name and message", () => {
    const err = new UnauthenticatedError();
    expect(err.name).toBe("UnauthenticatedError");
    expect(err.message).toBe("Unauthenticated");
  });

  it("both are Error instances", () => {
    expect(new ForbiddenError()).toBeInstanceOf(Error);
    expect(new UnauthenticatedError()).toBeInstanceOf(Error);
  });
});
