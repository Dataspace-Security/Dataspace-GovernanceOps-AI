"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui";
import { error as toastError, success as toastSuccess } from "@/lib/toast";
import { Field } from "@/components/auth/Field";
import { EmailChip } from "@/components/auth/steps/EmailChip";
import { lookupEmail } from "@/components/auth/api";

/**
 * OTP-based password reset (Better Auth emailOTP plugin, type "forget-password"):
 *   1. request — email → code is sent (always "sent" so addresses aren't probed)
 *   2. reset   — code + new password → password replaced, lock cleared, audited
 */
type Step = "request" | "reset" | "done";

const OTP_LENGTH = 6;
const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordClient({
  initialEmail = "",
}: {
  initialEmail?: string;
}) {
  const t = useTranslations("Auth");
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function sendCode(): Promise<boolean> {
    // Better Auth resolves with { data, error } instead of throwing.
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "forget-password",
    });
    if (error) {
      const message =
        error.status === 429
          ? t("tooManyAttempts")
          : (error.message ?? t("errorGeneric"));
      toastError(message);
      return false;
    }
    return true;
  }

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) return setErrors({ email: t("invalidEmail") });
    setErrors({});
    setEmail(value);
    setLoading(true);
    // Accounts without a password credential (Google / email-code sign-in,
    // or admin-invited and never activated) cannot be reset — point them at
    // the right path instead of sending a code that will fail.
    const who = await lookupEmail(value);
    if (who.ok && who.data.status === "oauth") {
      setLoading(false);
      return setErrors({ email: t("resetNoPassword") });
    }
    if (who.ok && who.data.status === "invited") {
      setLoading(false);
      return setErrors({ email: t("resetInvited") });
    }
    if (await sendCode()) {
      toastSuccess(t("resetCodeSent"));
      setStep("reset");
    }
    setLoading(false);
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (otp.length !== OTP_LENGTH) next.otp = t("invalidOtp");
    if (password.length < MIN_PASSWORD) next.password = t("passwordHint");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    const { error } = await authClient.emailOtp.resetPassword({
      email,
      otp,
      password,
    });
    setLoading(false);
    if (error) {
      const message = error.message ?? t("couldNotVerify");
      setErrors({ otp: message });
      toastError(message);
      return;
    }
    toastSuccess(t("passwordUpdated"));
    setStep("done");
  }

  async function handleResend() {
    setLoading(true);
    if (await sendCode()) toastSuccess(t("resent"));
    setLoading(false);
  }

  const titles: Record<Step, string> = {
    request: t("resetTitle"),
    reset: t("resetSetTitle"),
    done: t("resetDoneTitle"),
  };
  const subtitles: Record<Step, string> = {
    request: t("resetSubtitle"),
    reset: t("resetSetSubtitle"),
    done: t("resetDoneSubtitle"),
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <p className="text-primary mb-1.5 text-xs font-bold tracking-wider uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {titles[step]}
        </h1>
        <p className="text-muted-foreground mt-1.5 text-sm">
          {subtitles[step]}
        </p>
      </div>

      {step === "request" && (
        <form onSubmit={handleRequest} className="space-y-4" noValidate>
          <Field
            id="email"
            label={t("email")}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            error={errors.email}
            autoFocus
            required
          />
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? t("resending") : t("sendResetCode")}
          </Button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={handleReset} className="space-y-4" noValidate>
          <EmailChip
            email={email}
            disabled={loading}
            onChange={() => setStep("request")}
          />
          <Field
            id="otp"
            label={t("resetCodeLabel")}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            placeholder="000000"
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))
            }
            disabled={loading}
            error={errors.otp}
            className="h-14 text-center font-mono text-2xl tracking-[0.5em]"
            autoFocus
          />
          <Field
            id="new-password"
            label={t("newPassword")}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            error={errors.password}
            hint={t("passwordHint")}
          />
          <Button
            type="submit"
            disabled={loading || otp.length !== OTP_LENGTH || !password}
            className="w-full"
          >
            {loading ? t("saving") : t("setNewPassword")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={handleResend}
            className="w-full"
          >
            {t("resendCode")}
          </Button>
        </form>
      )}

      {step === "done" && (
        <Button href="/login" className="w-full">
          {t("backToLogin")}
        </Button>
      )}

      {step !== "done" && (
        <p className="mt-6 text-center text-sm">
          <Link
            href="/login"
            className="text-primary font-medium hover:underline"
          >
            &larr; {t("backToLogin")}
          </Link>
        </p>
      )}
    </div>
  );
}
