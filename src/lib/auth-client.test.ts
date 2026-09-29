import { describe, it, expect, vi, beforeEach } from "vitest";
import { authClient } from "@/lib/auth-client";

// ── auth-client configuration ──────────────────────────────────

describe("authClient", () => {
  it("is an object with signIn, signUp, and signOut methods", () => {
    expect(authClient).toBeDefined();
    expect(authClient.signIn).toBeDefined();
    expect(authClient.signUp).toBeDefined();
    expect(authClient.signOut).toBeDefined();
    expect(typeof authClient.signIn.email).toBe("function");
    expect(typeof authClient.signIn.social).toBe("function");
    expect(typeof authClient.signUp.email).toBe("function");
    expect(typeof authClient.signOut).toBe("function");
  });

  it("has getSession method for fetching current session", () => {
    expect(typeof authClient.getSession).toBe("function");
  });

  it("exposes useSession via better-auth/react", async () => {
    const mod = await import("better-auth/react");
    expect(typeof mod.useSession).toBe("function");
  });
});
