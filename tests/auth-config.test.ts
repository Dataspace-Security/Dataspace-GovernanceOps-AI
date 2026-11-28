import { describe, it, expect } from "vitest";

/**
 * AUTHZ-03 (docs/review/2026-11-22): pre-account takeover. An attacker
 * registered `victim@corp.com` with a password of their choice; when the
 * victim later clicked "Sign in with Google", better-auth implicitly linked
 * Google to the attacker's unverified local account, which kept the
 * attacker's password and 30-day sessions. This test pins the two
 * configuration lines that close it:
 *
 *  - `emailAndPassword.requireEmailVerification` must be true, so a fresh
 *    password sign-up no longer mints an immediately-usable session;
 *  - `account.accountLinking.requireLocalEmailVerified` must not be
 *    explicitly disabled, so the better-auth default (true — confirmed at
 *    better-auth/dist/oauth2/link-account.mjs) applies: an unverified local
 *    account refuses to be linked to a trusted OAuth provider.
 *
 * The instance is imported for real (it only needs env fallbacks, no
 * database connection at construction), so the assertion is against the
 * actual configured options, not a copy of them.
 */
async function loadAuthOptions() {
  // Import after the file is read so vitest's transform + our server-only
  // mock apply; the module has no top-level DB calls.
  const mod = await import("../src/auth");
  const auth = mod.auth as unknown as {
    options: {
      emailAndPassword: { requireEmailVerification?: boolean };
      account: {
        accountLinking?: { requireLocalEmailVerified?: boolean };
      };
    };
  };
  return auth.options;
}

describe("AUTHZ-03: unverified-account configuration", () => {
  it("requires email verification for email/password sign-ups", async () => {
    const opts = await loadAuthOptions();
    expect(opts.emailAndPassword.requireEmailVerification).toBe(true);
  }, 15_000);

  it("does not disable the local-verified-account OAuth link check", async () => {
    const opts = await loadAuthOptions();
    const flag = opts.account.accountLinking?.requireLocalEmailVerified;
    // Explicit `false` re-opens the exploit (better-auth default is true).
    expect(flag).not.toBe(false);
  });
});
