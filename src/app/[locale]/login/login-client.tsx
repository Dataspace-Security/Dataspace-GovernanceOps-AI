"use client";

import { useState, useEffect, useCallback } from "react";
import { authClient } from "@/lib/auth-client";
import { error } from "@/lib/toast";

// ── Types ───────────────────────────────────────────────────────
type AuthState =
  | { status: "loading" }
  | {
      status: "authenticated";
      user: { id: string; email?: string; name?: string };
    }
  | { status: "unauthenticated" };

// ── Component ──────────────────────────────────────────────────
export default function LoginClient() {
  const [authState, setAuthState] = useState<AuthState>({ status: "loading" });
  const [loading, setLoading] = useState(false);

  // ── Session polling via Better Auth hook ──────────────────────
  // useSession returns a store with { data: { user, session }, ... }
  const sessionAtom = authClient.useSession();

  useEffect(() => {
    if (!sessionAtom?.data) return;
    const user = sessionAtom.data.user;
    // queueMicrotask avoids React 19's synchronous-setState-in-effect lint
    // rule while still updating the auth state promptly.
    queueMicrotask(() =>
      setAuthState(
        user?.id
          ? { status: "authenticated", user }
          : { status: "unauthenticated" },
      ),
    );
  }, [sessionAtom]);

  // ── Initial session check ─────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      try {
        const { data } = await authClient.getSession();
        if (!cancelled) {
          setAuthState(
            data?.user?.id
              ? { status: "authenticated", user: data.user }
              : { status: "unauthenticated" },
          );
        }
      } catch {
        if (!cancelled) setAuthState({ status: "unauthenticated" });
      }
    };

    checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Show OAuth callback errors (e.g. account_not_linked) ──────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (!err) return;
    if (err === "account_not_linked") {
      error(
        "Account not linked",
        "This email already has an account. Sign in with email/password first, or use the same Google account that matches that email.",
      );
    } else if (err === "unable_to_link_account") {
      error(
        "Could not link Google",
        "Please try again, or sign in with email and password.",
      );
    } else {
      error("Sign-in failed", err.replace(/_/g, " "));
    }
    params.delete("error");
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
    window.history.replaceState({}, "", next);
  }, []);

  // ── Redirect on auth ──────────────────────────────────────────
  useEffect(() => {
    if (authState.status !== "authenticated") return;
    const locale =
      typeof window !== "undefined"
        ? window.location.pathname.split("/")[1]
        : "en";
    window.location.href = `/${locale}`;
  }, [authState]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleOAuthSignIn = useCallback(
    async (provider: "google" | "microsoft") => {
      setLoading(true);
      try {
        await authClient.signIn.social({
          provider,
          callbackURL: window.location.href,
        });
      } catch (e) {
        error(
          `${provider === "google" ? "Google" : "Microsoft"} sign-in failed`,
          e instanceof Error ? e.message : "Unknown error",
        );
        setLoading(false);
      }
    },
    [],
  );

  const handleEmailSignIn = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setLoading(true);

      const formData = new FormData(e.currentTarget);
      const email = (formData.get("email") as string)?.trim();
      const password = formData.get("password") as string;

      if (!email || !password) {
        error("Missing fields", "Please enter both email and password.");
        setLoading(false);
        return;
      }

      try {
        await authClient.signIn.email({
          email,
          password,
          callbackURL: window.location.href,
        });
      } catch (e) {
        error(
          "Sign-in failed",
          e instanceof Error ? e.message : "Invalid credentials.",
        );
        setLoading(false);
      }
    },
    [],
  );

  // ── Loading state ─────────────────────────────────────────────
  if (authState.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
      </div>
    );
  }

  // ── Login form ────────────────────────────────────────────────
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Sign in to GovernanceOps AI
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Access your compliance dashboard
          </p>
        </div>

        {/* OAuth providers */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => handleOAuthSignIn("google")}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.3v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </button>

          <button
            type="button"
            onClick={() => handleOAuthSignIn("microsoft")}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 23 23" aria-hidden="true">
              <rect x="1" y="1" width="10" height="10" fill="#f25022" />
              <rect x="12" y="1" width="10" height="10" fill="#00a4ef" />
              <rect x="1" y="12" width="10" height="10" fill="#7fba00" />
              <rect x="12" y="12" width="10" height="10" fill="#ffb900" />
            </svg>
            Continue with Microsoft
          </button>
        </div>

        {/* Divider */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-gray-50 px-2 text-gray-500">
              Or continue with email
            </span>
          </div>
        </div>

        {/* Email / password form */}
        <form onSubmit={handleEmailSignIn} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={loading}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={loading}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* Sign-up / forgot-password links */}
        <p className="text-center text-sm text-gray-600">
          {"Don't have an account? "}
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              const locale =
                typeof window !== "undefined"
                  ? window.location.pathname.split("/")[1]
                  : "en";
              window.location.href = `/${locale}/login?mode=signup`;
            }}
            className="font-medium text-blue-600 hover:text-blue-500 disabled:opacity-50"
          >
            Sign up
          </button>
          <span className="mx-2 text-gray-400">|</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              const locale =
                typeof window !== "undefined"
                  ? window.location.pathname.split("/")[1]
                  : "en";
              window.location.href = `/${locale}/forgot-password`;
            }}
            className="font-medium text-blue-600 hover:text-blue-500 disabled:opacity-50"
          >
            Forgot password?
          </button>
        </p>
      </div>
    </div>
  );
}
