"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui";
import { BrandLogo } from "@/components/BrandLogo";
import {
  ArrowRight,
  Check,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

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
    // Use Better Auth's public signup endpoint with all required fields
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          orgName: form.orgName,
          phone: form.phone,
          consent: form.consent,
          termsAccepted: form.termsAccepted,
        }),
      });
      const result = await res.json();
      setLoading(false);

      if (!res.ok || result.error) {
        const msg =
          result?.issues?.fieldErrors
            ? Object.values(result.issues.fieldErrors).flat().join(", ")
            : result?.error || t("couldNotCreate");
        toast.error(msg);
        return;
      }

      if (result.existing) {
        toast.error(t("emailAlreadyRegistered"));
        return;
      }

      toast.success(result.verified ? t("welcome") : t("checkYourEmail"));
      router.push(result.verified ? "/frameworks" : "/verify-email");
      router.refresh();
    } catch (e) {
      setLoading(false);
      toast.error(
        `${t("couldNotCreate")}${e instanceof Error ? ": " + e.message : ""}`,
      );
    }
  }

  const inputCls =
    "focus-visible:border-primary focus-visible:ring-primary/20 bg-background h-10 w-full rounded-lg border border-border/80 px-3.5 text-sm outline-none transition-all placeholder:text-muted-foreground/60 focus-visible:ring-4 lg:h-12";

  return (
    <div className="bg-background flex h-svh overflow-hidden">
      {/* Left: product story */}
      <section className="relative hidden w-[60%] overflow-hidden bg-[#17143b] text-white lg:flex lg:flex-col">
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, white 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
          aria-hidden
        />
        <div
          className="absolute -top-40 -left-32 h-[30rem] w-[30rem] rounded-full bg-violet-500/25 blur-[110px]"
          aria-hidden
        />
        <div
          className="absolute -right-40 -bottom-44 h-[34rem] w-[34rem] rounded-full bg-cyan-400/15 blur-[120px]"
          aria-hidden
        />

        <div className="relative z-10 flex h-full flex-col px-10 py-8 xl:px-16 xl:py-10">
          <Link href="/" className="inline-flex w-fit">
            <BrandLogo height={34} width={164} onDark />
          </Link>

          <div className="my-auto max-w-xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden />
              Compliance Operations, Unified
            </div>
            <h2 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-balance xl:text-5xl">
              Build Trust From Your
              <span className="block bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
                Very First Control.
              </span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/70 xl:text-base">
              Launch DPDP, SEBI CSCRF and ISO 27001 workspaces, monitor
              readiness and keep every compliance action accountable.
            </p>

            <div className="mt-7 rounded-2xl border border-white/12 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-md xl:p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-white/55">Compliance Posture</p>
                  <p className="mt-1 text-lg font-bold">Workspace Ready</p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" aria-hidden />
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <HeroMetric value="3" label="Frameworks" />
                <HeroMetric value="237" label="Controls" />
                <HeroMetric value="100%" label="Owned" />
              </div>
            </div>

            <ul className="mt-5 grid gap-2 text-xs text-white/75 xl:grid-cols-2">
              <HeroBenefit>Role-Based Workspaces</HeroBenefit>
              <HeroBenefit>Audit-Ready Evidence</HeroBenefit>
              <HeroBenefit>Progress in Real Time</HeroBenefit>
              <HeroBenefit>Privacy-First by Design</HeroBenefit>
            </ul>
          </div>

          <p className="flex items-center gap-2 text-xs text-white/45">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
            Your Organisation Data Stays Securely Isolated.
          </p>
        </div>
      </section>

      {/* Right: account form */}
      <section className="flex h-full w-full items-center justify-center overflow-hidden px-5 py-4 sm:px-8 lg:w-[40%] xl:px-10">
        <div className="w-full max-w-xl lg:-translate-y-1">
          <Link href="/" className="mb-4 inline-flex lg:hidden">
            <BrandLogo height={32} width={154} />
          </Link>

          <div className="mb-4 lg:mb-6">
            <p className="text-primary mb-1.5 text-xs font-bold tracking-wider uppercase lg:mb-2">
              Get Started
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              {t("signupTitle")}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-sm lg:mt-2">
              {t("signupSubtitle")}
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3 lg:space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:gap-4">
              <FormField id="orgName" label={t("orgName")}>
                <input
                  id="orgName"
                  name="organization"
                  required
                  autoComplete="organization"
                  placeholder="Acme Technologies"
                  value={form.orgName}
                  onChange={(e) => update("orgName", e.target.value)}
                  className={inputCls}
                />
              </FormField>
              <FormField id="name" label={t("yourName")}>
                <input
                  id="name"
                  name="name"
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  className={inputCls}
                />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:gap-4">
              <FormField id="signup-email" label={t("email")}>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  className={inputCls}
                />
              </FormField>
              <FormField id="phone" label="Mobile number">
                <input
                  id="phone"
                  name="tel"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  className={inputCls}
                />
              </FormField>
            </div>

            <FormField id="new-password" label={t("password")}>
              <input
                id="new-password"
                name="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Create a secure password"
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                className={inputCls}
                aria-describedby="password-hint"
              />
              <p
                id="password-hint"
                className="text-muted-foreground mt-1 text-[11px]"
              >
                {t("passwordHint")}
              </p>
            </FormField>

            <div className="border-border/70 bg-surface-muted/40 space-y-2 rounded-xl border p-3 lg:space-y-3 lg:p-4">
              <ConsentRow
                checked={form.consent}
                onChange={(checked) => update("consent", checked)}
              >
                {t("consent")}{" "}
                <Link
                  href="/privacy"
                  className="text-primary font-semibold hover:underline"
                >
                  {t("privacyNotice")}
                </Link>
                .
              </ConsentRow>
              <ConsentRow
                checked={form.termsAccepted}
                onChange={(checked) => update("termsAccepted", checked)}
              >
                {t("terms")}{" "}
                <Link
                  href="/terms"
                  className="text-primary font-semibold hover:underline"
                >
                  {t("termsLink")}
                </Link>
                .
              </ConsentRow>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full gap-2 rounded-lg text-sm font-bold lg:h-12 lg:text-base"
            >
              {loading ? t("creating") : t("createAccount")}
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden />}
            </Button>
          </form>

          <p className="text-muted-foreground mt-3 text-center text-sm lg:mt-5">
            {t("haveAccount")}{" "}
            <Link
              href="/login"
              className="text-primary font-bold hover:underline"
            >
              {t("logIn")}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

function FormField({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold lg:mb-1.5 lg:text-sm"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function ConsentRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-xs">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="border-border text-primary focus:ring-primary/20 mt-0.5 h-4 w-4 shrink-0 rounded"
      />
      <span className="text-muted-foreground leading-5">{children}</span>
    </label>
  );
}

function HeroMetric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
      <p className="text-lg font-extrabold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[10px] text-white/50">{label}</p>
    </div>
  );
}

function HeroBenefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
      {children}
    </li>
  );
}
