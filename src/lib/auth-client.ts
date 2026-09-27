"use client";

import { createAuthClient } from "better-auth/client";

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
  baseURL: typeof window !== "undefined"
    ? `${window.location.origin}/api/auth`
    : process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL}/api/auth`
      : "http://localhost:3000/api/auth",
});
