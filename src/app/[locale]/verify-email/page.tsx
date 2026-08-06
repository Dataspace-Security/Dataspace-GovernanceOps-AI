"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";
import { Link } from "@/i18n/navigation";
import { Button, Card, Section } from "@/components/ui";

function VerifyEmailInner() {
  const t = useTranslations("Auth");
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [loading, setLoading] = useState(false);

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
    if (res.ok) toast.success(t("resent"));
    else toast.error(t("couldNotCreate"));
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
        <div className="mt-6 flex flex-col gap-2">
          {email && (
            <Button onClick={resend} disabled={loading} variant="secondary">
              {loading ? t("resending") : t("resendButton")}
            </Button>
          )}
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
