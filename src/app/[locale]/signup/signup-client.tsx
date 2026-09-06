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
    phone: "",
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

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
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
      const fieldErrors = data.issues?.fieldErrors as
        Record<string, string[]> | undefined;
      const firstFieldError = fieldErrors
        ? Object.values(fieldErrors).flat()[0]
        : undefined;
      toast.error(firstFieldError ?? data.error ?? t("couldNotCreate"));
      return;
    }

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
    router.push("/frameworks");
    router.refresh();
  }

  const inputCls =
    "focus-visible:border-primary focus-visible:ring-primary/20 bg-background w-full rounded-lg border border-border/80 px-4 py-3 text-sm outline-none transition-all focus-visible:ring-4";

  return (
    <div className="bg-background flex min-h-screen">
      <div className="flex w-full flex-col justify-center px-6 py-12 sm:px-12 lg:w-1/2 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <Link href="/" className="mb-10 inline-block">
            <BrandLogo height={40} width={180} />
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t("signupTitle")}
          </h1>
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
                className={inputCls}
              />
              <p className="text-muted-foreground mt-1 text-xs">
                {t("passwordHint")}
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                Mobile number
              </label>
              <input
                type="tel"
                required
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                className={inputCls}
              />
              <p className="text-muted-foreground mt-1 text-xs">
                Used for Cashfree billing and payment notifications.
              </p>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(e) => update("consent", e.target.checked)}
                  className="border-border/80 text-primary focus:ring-primary/20 mt-1 h-4 w-4 rounded"
                />
                <span className="text-muted-foreground leading-relaxed">
                  {t("consent")}{" "}
                  <Link
                    href="/privacy"
                    className="text-primary font-medium hover:underline"
                  >
                    {t("privacyNotice")}
                  </Link>
                  .
                </span>
              </label>

              <label className="mt-3 flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.termsAccepted}
                  onChange={(e) => update("termsAccepted", e.target.checked)}
                  className="border-border/80 text-primary focus:ring-primary/20 mt-1 h-4 w-4 rounded"
                />
                <span className="text-muted-foreground leading-relaxed">
                  {t("terms")}{" "}
                  <Link
                    href="/terms"
                    className="text-primary font-medium hover:underline"
                  >
                    {t("termsLink")}
                  </Link>
                  .
                </span>
              </label>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="mt-4 h-12 w-full rounded-lg text-base font-bold"
            >
              {loading ? t("creating") : t("createAccount")}
            </Button>
          </form>

          <p className="text-muted-foreground mt-6 text-center text-sm">
            {t("haveAccount")}{" "}
            <Link
              href="/login"
              className="text-primary font-bold hover:underline"
            >
              {t("logIn")}
            </Link>
          </p>
        </div>
      </div>

      <div className="bg-primary/5 border-border/50 relative hidden w-1/2 flex-col items-center justify-center overflow-hidden border-l lg:flex">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, var(--primary) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="bg-primary/20 absolute top-[-10%] left-[-10%] h-[40vw] w-[40vw] rounded-full blur-[120px]" />
        <div className="bg-accent/20 absolute right-[-10%] bottom-[-10%] h-[40vw] w-[40vw] rounded-full blur-[120px]" />

        <div className="relative z-10 max-w-lg p-12 text-center">
          <div className="bg-primary/10 text-primary mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold shadow-sm">
            Get Started
          </div>
          <h2 className="text-foreground mb-4 text-4xl font-extrabold tracking-tight">
            Compliance, <br />
            <span className="text-primary">Simplified.</span>
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Create an account to automate DPDP, SEBI, and ISO 27001 compliance
            without the spreadsheets.
          </p>
        </div>
      </div>
    </div>
  );
}
