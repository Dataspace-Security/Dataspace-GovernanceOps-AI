"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import { Field } from "../Field";
import { EmailChip } from "./EmailChip";

interface OtpStepProps {
  email: string;
  /** Explains what the code is for (verification vs. passwordless sign-in). */
  intro: string;
  loading: boolean;
  error?: string;
  onSubmit: (otp: string) => void;
  onResend: () => Promise<boolean>;
  onChangeEmail: () => void;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_S = 30;

export function OtpStep({
  email,
  intro,
  loading,
  error,
  onSubmit,
  onResend,
  onChangeEmail,
}: OtpStepProps) {
  const t = useTranslations("Auth");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length !== OTP_LENGTH) return;
    onSubmit(otp);
  }

  async function handleResend() {
    setResending(true);
    const sent = await onResend();
    setResending(false);
    if (sent) setCooldown(RESEND_COOLDOWN_S);
  }

  const busy = loading || resending;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-muted-foreground text-sm">{intro}</p>
      <EmailChip email={email} disabled={busy} onChange={onChangeEmail} />
      <Field
        id="otp"
        label={t("otpLabel")}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        placeholder="000000"
        value={otp}
        onChange={(e) =>
          setOtp(e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))
        }
        disabled={busy}
        error={error}
        className="h-14 text-center font-mono text-2xl tracking-[0.5em]"
        autoFocus
      />
      <Button
        type="submit"
        disabled={busy || otp.length !== OTP_LENGTH}
        className="w-full"
      >
        {loading ? t("verifying") : t("verifyButton")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={busy || cooldown > 0}
        onClick={handleResend}
        className="w-full"
      >
        {resending
          ? t("resending")
          : cooldown > 0
            ? t("resendIn", { seconds: cooldown })
            : t("resendCode")}
      </Button>
    </form>
  );
}
