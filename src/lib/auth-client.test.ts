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

  it("has useSession hook for reactive session state", () => {
    // Must be an actual function, not merely defined: the vanilla
    // "better-auth/client" build proxies unknown properties into API calls, so
    // `toBeDefined()` alone passes even when the React hook is absent — which
    // is how a broken login page shipped green. Only the "better-auth/react"
    // entry point attaches a real `useSession`.
    expect(typeof authClient.useSession).toBe("function");
  });
});
