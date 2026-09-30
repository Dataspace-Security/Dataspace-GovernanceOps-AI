"use client";

// The React entry point, NOT "better-auth/client": only this build attaches the
// React hooks (`useSession`). The vanilla client proxies unknown properties into
// API calls, so `authClient.useSession` looks present but is not a usable hook —
// which crashed the login page with "useSession is not a function".
import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";

/**
 * Better Auth client for browser-side operations.
 *
 * Created once and re-exported so every client component shares the same
 * instance (session cookie, broadcast channel, etc.).
 *
 * Usage:
 *   import { authClient } from "@/lib/auth-client";
 *
 *   // Get current session
 *   const { data: session } = await authClient.getSession();
 *
 *   // OAuth sign-in
 *   await authClient.signIn.social({ provider: "google" });
 *
 *   // Email/password sign-in
 *   await authClient.signIn.email({ email, password });
 *
 *   // Sign out
 *   await authClient.signOut();
 *
 *   // Reactive session hook (React)
 *   import { useSession } from "better-auth/react";
 *   const session = useSession();
 */

export const authClient = createAuthClient({
  // Passwordless email-OTP sign-in (server: emailOTP plugin in src/auth.ts).
  plugins: [emailOTPClient()],
  baseURL:
    typeof window !== "undefined"
      ? `${window.location.origin}/api/auth`
      : process.env.NEXT_PUBLIC_APP_URL
        ? `${process.env.NEXT_PUBLIC_APP_URL}/api/auth`
        : "http://localhost:3000/api/auth",
});
