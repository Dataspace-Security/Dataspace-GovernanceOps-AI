"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Link, useRouter } from "@/i18n/navigation";
import { error, success } from "@/lib/toast";

export type ForgotPasswordProps = {
  initialMode: "request" | "reset";
};

// ── Component ───────────────────────────────────────────────────
export function ForgotPasswordClient({ initialMode }: ForgotPasswordProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode] = useState(initialMode);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetDone, setResetDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (mode === "reset") {
      // Reset mode: verify OTP + set new password
      if (!otp || !newPassword) {
        error("Missing fields", "Please enter the OTP and new password.");
        return;
      }
      setLoading(true);
      try {
        await authClient.resetPassword({
          token: otp,
          newPassword,
        });
        setResetDone(true);
        success(
          "Password reset",
          "You can now sign in with your new password.",
        );
      } catch (err) {
        error(
          "Reset failed",
          err instanceof Error ? err.message : "Invalid or expired code.",
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // Request mode: send password-reset OTP
    if (!email) {
      error("Email required", "Please enter your email address.");
      return;
    }

    setLoading(true);
    try {
      await authClient.requestPasswordReset({ email });
      setSubmitted(true);
      success(
        "Check your email",
        "If an account exists, you'll receive a reset code.",
      );
    } catch {
      // Always show success — don't reveal whether email exists.
      setSubmitted(true);
      success(
        "Check your email",
        "If an account exists, you'll receive a reset code.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md space-y-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Check your email</h1>
          <p className="text-gray-600">
            If an account with <strong>{email}</strong> exists, we've sent a
            password-reset link. The link expires in 10 minutes.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            {mode === "request" ? "Reset your password" : "Set a new password"}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {mode === "request"
              ? "Enter your email and we'll send you a reset code"
              : "Enter the code from your email and choose a new password"}
          </p>
        </div>

        {resetDone ? (
          <div className="text-center">
            <p className="font-medium text-green-600">
              Password updated successfully.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Back to sign in
            </Link>
          </div>
        ) : submitted && mode === "request" ? (
          <div className="text-center">
            <p className="text-gray-600">
              If an account with <strong>{email}</strong> exists, we've sent a
              reset code. It expires in 10 minutes.
            </p>
            <Link
              href={`/forgot-password?mode=reset&email=${encodeURIComponent(email)}`}
              className="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Enter reset code
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                placeholder="you@example.com"
              />
            </div>

            {mode === "reset" && (
              <>
                <div>
                  <label
                    htmlFor="otp"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Reset code
                  </label>
                  <input
                    id="otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    required
                    disabled={loading}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                    placeholder="6-digit code"
                    maxLength={8}
                  />
                </div>

                <div>
                  <label
                    htmlFor="newPassword"
                    className="block text-sm font-medium text-gray-700"
                  >
                    New password
                  </label>
                  <input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    required
                    minLength={8}
                    disabled={loading}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                    placeholder="At least 8 characters"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading
                ? mode === "request"
                  ? "Sending…"
                  : "Resetting…"
                : mode === "request"
                  ? "Send reset code"
                  : "Set new password"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-gray-600">
          <Link
            href="/login"
            className="font-medium text-blue-600 hover:text-blue-500"
          >
            &larr; Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
