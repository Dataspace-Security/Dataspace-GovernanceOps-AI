"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";
import { Link } from "@/i18n/navigation";
import { Button, Card, Input, Section } from "@/components/ui";

const OTP_STORAGE_KEY = "dss_dev_otp"; // dev-only: stored in sessionStorage for convenience

function VerifyEmailInner() {
  const t = useTranslations("Auth");
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  // Auto-fetch OTP from dev endpoint on mount.
  if (email && devOtp === null) {
    (async () => {
      try {
        const res = await fetch(
          `/api/auth/dev-otp?email=${encodeURIComponent(email)}`,
        );
        const data = await res.json().catch(() => null);
        if (data?.otp) setDevOtp(data.otp);
      } catch {
        /* dev convenience only */
      }
    })();
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!email || otp.length !== 6) {
      toast.error(t("invalidOtp") ?? "Enter a valid 6-digit code.");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({ email, otp }),
    });
    setLoading(false);

    if (res.ok) {
      toast.success(t("verifiedSuccess"));
      setTimeout(() => {
        window.location.href = "/login";
      }, 1200);
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error ?? t("couldNotVerify"));
    }
  }

  async function resend() {
    if (!email) return;
    setLoading(true);
    const res = await fetch("/api/auth/resend-verification", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({ email }),
    });
    setLoading(false);
    if (res.ok) {
      toast.success(t("resent"));
    } else {
      toast.error(t("couldNotCreate"));
    }
  }

  return (
    <Section>
      <Card className="mx-auto max-w-md text-center">
        <div className="bg-accent text-primary mx-auto grid h-14 w-14 place-items-center rounded-full">
          <MailCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold">{t("verifyTitle")}</h1>
        <p className="text-muted-foreground mt-2 text-sm">{t("verifyBody")}</p>
        {email && <p className="mt-2 text-sm font-medium">{email}</p>}

        {/* OTP Input */}
        <form onSubmit={verifyOtp} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              {t("otpLabel") ?? "Verification code"}
            </label>
            <Input
              type="text"
              inputMode="numeric"
              maxLength={6}
              pattern="\d{6}"
              placeholder="000000"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="h-14 text-center font-mono text-2xl tracking-[0.5em]"
              required
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading
              ? (t("verifying") ?? "Verifying…")
              : (t("verifyButton") ?? "Verify")}
          </Button>
        </form>

        {/* Dev: show OTP from server logs */}
        {devOtp && (
          <p className="bg-warning/10 text-warning mt-4 rounded-md px-3 py-2 text-xs">
            Dev OTP: <span className="font-mono font-bold">{devOtp}</span>
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={resend} disabled={loading} variant="secondary">
            {loading ? t("resending") : t("resendButton")}
          </Button>
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground text-sm"
          >
            {t("backToLogin")}
          </Link>
        </div>
      </Card>
    </Section>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailInner />
    </Suspense>
  );
}
