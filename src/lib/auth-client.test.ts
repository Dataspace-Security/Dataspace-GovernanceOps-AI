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
    // useSession is exported from better-auth/react; verify it's accessible
    expect(() => {
      // This won't run the hook (no React render context), but confirms
      // the export exists and is callable.
      expect(authClient.useSession).toBeDefined();
    }).not.toThrow();
  });
});
