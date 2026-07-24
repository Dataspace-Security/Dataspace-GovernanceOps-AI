"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, Card, Section } from "@/components/ui";

export default function SignupPage() {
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      // Surface the first field-level validation message (breached password,
      // reserved org name, etc.) when the API returns structured issues.
      const fieldErrors = data.issues?.fieldErrors as
        | Record<string, string[]>
        | undefined;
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
    "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2";

  return (
    <Section>
      <Card className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">{t("signupTitle")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("signupSubtitle")}
        </p>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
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
            <label className="mb-1 block text-sm font-medium">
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
            <label className="mb-1 block text-sm font-medium">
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
            <label className="mb-1 block text-sm font-medium">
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

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(e) => update("consent", e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-muted-foreground">
              {t("consent")}{" "}
              <Link href="/privacy" className="text-primary underline">
                {t("privacyNotice")}
              </Link>
              .
            </span>
          </label>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.termsAccepted}
              onChange={(e) => update("termsAccepted", e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-muted-foreground">
              {t("terms")}{" "}
              <Link href="/terms" className="text-primary underline">
                {t("termsLink")}
              </Link>
              .
            </span>
          </label>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? t("creating") : t("createAccount")}
          </Button>
        </form>

        <p className="text-muted-foreground mt-6 text-center text-sm">
          {t("haveAccount")}{" "}
          <Link href="/login" className="text-primary font-medium">
            {t("logIn")}
          </Link>
        </p>
      </Card>
    </Section>
  );
}
