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
    setLoading(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      toast.error(data.error ?? t("couldNotCreate"));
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
