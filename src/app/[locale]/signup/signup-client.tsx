"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui";
import { BrandLogo } from "@/components/BrandLogo";
import { csrfHeaders } from "@/lib/csrf";

export function SignupClient() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    orgName: "",
    consent: false,
    termsAccepted: false,
  });
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) {
      toast.error(t("consentRequired"));
      return;
    }
    if (!form.termsAccepted) {
      toast.error(t("termsRequired"));
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      // Surface the first field-level validation message (breached password,
      // reserved org name, etc.) when the API returns structured issues.
      const fieldErrors = data.issues?.fieldErrors as
        Record<string, string[]> | undefined;
      const firstFieldError = fieldErrors
        ? Object.values(fieldErrors).flat()[0]
        : undefined;
      toast.error(firstFieldError ?? data.error ?? t("couldNotCreate"));
      return;
    }

    // Already-registered path: guide the user to log in instead of silently
    // succeeding. The API returns { ok: true, existing: true }.
    if (data.existing) {
      toast(t("alreadyRegistered"));
      router.push(`/login?email=${encodeURIComponent(form.email)}`);
      return;
    }

    if (!data.verified) {
      toast.success(t("checkEmail"));
      router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
      return;
    }

    const login = await signIn("credentials", {
      email: form.email,
      password: form.password,
      redirect: false,
    });
    if (login?.error) {
      router.push("/login");
      return;
    }
    toast.success(t("welcome"));
    // A fresh org has no assessments yet — land on the framework catalog so
    // the first step (pick DPDP / SEBI workspace) is obvious.
    router.push("/frameworks");
    router.refresh();
  }

  const inputCls =
    "focus-visible:border-primary focus-visible:ring-primary/20 bg-background w-full rounded-lg border border-border/80 px-4 py-3 text-sm outline-none transition-all focus-visible:ring-4";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left: Form */}
      <div className="flex w-full flex-col justify-center px-6 py-12 sm:px-12 lg:w-1/2 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <Link href="/" className="mb-10 inline-block">
            <BrandLogo height={40} width={180} />
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">{t("signupTitle")}</h1>
          <p className="text-muted-foreground mt-2 text-base">
            {t("signupSubtitle")}
          </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              {t("orgName")}
            </label>
            <input
              required
              value={form.orgName}
              onChange={(e) => update("orgName", e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              {t("yourName")}
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              {t("email")}
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              {t("password")}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              className="focus-visible:border-primary focus-visible:ring-primary/20 bg-background w-full rounded-lg border border-border/80 px-4 py-3 text-sm outline-none transition-all focus-visible:ring-4"
            />
            <p className="text-muted-foreground mt-1 text-xs">
              {t("passwordHint")}
            </p>
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={(e) => update("consent", e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-border/80 text-primary focus:ring-primary/20"
              />
              <span className="text-muted-foreground leading-relaxed">
                {t("consent")}{" "}
                <Link href="/privacy" className="text-primary hover:underline font-medium">
                  {t("privacyNotice")}
                </Link>
                .
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm mt-3">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(e) => update("termsAccepted", e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-border/80 text-primary focus:ring-primary/20"
              />
              <span className="text-muted-foreground leading-relaxed">
                {t("terms")}{" "}
                <Link href="/terms" className="text-primary hover:underline font-medium">
                  {t("termsLink")}
                </Link>
                .
              </span>
            </label>
          </div>

          <Button type="submit" disabled={loading} className="w-full h-12 text-base font-bold rounded-lg mt-4">
            {loading ? t("creating") : t("createAccount")}
          </Button>
        </form>

        <p className="text-muted-foreground mt-6 text-center text-sm">
          {t("haveAccount")}{" "}
          <Link href="/login" className="text-primary font-bold hover:underline">
            {t("logIn")}
          </Link>
        </p>
        </div>
      </div>
      
      {/* Right: Branding Panel */}
      <div className="hidden lg:flex w-1/2 flex-col items-center justify-center bg-primary/5 relative overflow-hidden border-l border-border/50">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(circle at center, var(--primary) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
        <div className="absolute top-[-10%] left-[-10%] h-[40vw] w-[40vw] rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[30vw] w-[30vw] rounded-full bg-accent/20 blur-[100px]" />
        
        <div className="relative z-10 p-12 max-w-lg text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-bold text-primary mb-6 shadow-sm">
            Get Started
          </div>
          <h2 className="text-4xl font-extrabold tracking-tight mb-4 text-foreground">
            Compliance, <br />
            <span className="text-primary">Simplified.</span>
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Create an account to automate ISO 27001, SOC 2, and DPDP readiness without the spreadsheets.
          </p>
        </div>
      </div>
    </div>
  );
}
