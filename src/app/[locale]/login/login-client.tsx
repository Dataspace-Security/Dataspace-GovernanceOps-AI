"use client";

import { Suspense, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { homePathForRole } from "@/lib/utils";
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

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

// Auth.js bounces a failed sign-in back here as ?error=<AuthError.type>.
// Types it does not consider client-safe (a failed OAuth token exchange, an
// adapter fault) arrive masked as "Configuration", so anything unmapped falls
// back to a generic message — the real cause is only ever in the server log.
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked: "errorAccountNotLinked",
  AccountNotLinked: "errorAccountNotLinked",
  OAuthCallbackError: "errorOAuthCallback",
  AccessDenied: "errorAccessDenied",
};

function LoginInner() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const params = useSearchParams();
  const verified = params.get("verified");
  const authError = params.get("error");
  // Prefill from ?email= (e.g. redirected here from signup when the account
  // already exists) so the user only needs to enter their password.
  const { data: session, update: updateSession } = useSession();
  const [email, setEmail] = useState(() => params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);

    if (res?.error) {
      toast.error(t("invalidCredentials"));
      return;
    }
    toast.success(t("welcomeBack"));
    // Refresh session so the correct role-based home path resolves after
    // credentials sign-in (the pre-sign-in session has no role yet).
    await updateSession();
    router.push(homePathForRole(session?.user?.role));
    router.refresh();
  }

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
              Your Compliance Workspace
            </div>
            <h2 className="text-4xl leading-[1.08] font-extrabold tracking-tight text-balance xl:text-5xl">
              Welcome Back to
              <span className="block bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
                Confident Compliance.
              </span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/70 xl:text-base">
              Continue managing frameworks, closing control gaps and building an
              audit-ready compliance programme.
            </p>

            <div className="mt-7 rounded-2xl border border-white/12 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-md xl:p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-white/55">Governance Workspace</p>
                  <p className="mt-1 text-lg font-bold">
                    Everything in One Place
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" aria-hidden />
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <LoginMetric value="3" label="Frameworks" />
                <LoginMetric value="237" label="Controls" />
                <LoginMetric value="24/7" label="Visibility" />
              </div>
            </div>

            <ul className="mt-5 grid gap-2 text-xs text-white/75 xl:grid-cols-2">
              <LoginBenefit>Role-Based Workspaces</LoginBenefit>
              <LoginBenefit>Audit-Ready Evidence</LoginBenefit>
              <LoginBenefit>Progress in Real Time</LoginBenefit>
              <LoginBenefit>Privacy-First by Design</LoginBenefit>
            </ul>
          </div>

          <p className="flex items-center gap-2 text-xs text-white/45">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
            Secure Access to Your Organisation Workspace.
          </p>
        </div>
      </section>

      {/* Right: sign-in form */}
      <section className="flex h-full w-full items-center justify-center overflow-hidden px-5 py-4 sm:px-8 lg:w-[40%] xl:px-10">
        <div className="w-full max-w-xl lg:-translate-y-1">
          <Link href="/" className="mb-5 inline-flex lg:hidden">
            <BrandLogo height={32} width={154} />
          </Link>

          <div className="mb-6">
            <p className="text-primary mb-2 text-xs font-bold tracking-wider uppercase">
              Welcome Back
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight lg:text-4xl">
              {t("loginTitle")}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              {t("loginSubtitle")}
            </p>
          </div>

          <div aria-live="polite">
            {verified === "success" && (
              <p className="bg-success/15 text-success mb-4 rounded-lg px-3 py-2 text-sm">
                {t("verifiedSuccess")}
              </p>
            )}
            {verified === "expired" && (
              <p className="bg-danger/15 text-danger mb-4 rounded-lg px-3 py-2 text-sm">
                {t("verifiedExpired")}
              </p>
            )}
            {verified === "invalid" && (
              <p className="bg-danger/15 text-danger mb-4 rounded-lg px-3 py-2 text-sm">
                {t("verifiedInvalid")}
              </p>
            )}
            {authError && (
              <p className="bg-danger/15 text-danger mb-4 rounded-lg px-3 py-2 text-sm">
                {t(AUTH_ERROR_MESSAGES[authError] ?? "errorGeneric")}
              </p>
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                className="mb-1.5 block text-sm font-semibold"
                htmlFor="login-email"
              >
                {t("email")}
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="focus-visible:border-primary focus-visible:ring-primary/20 bg-background border-border/80 placeholder:text-muted-foreground/60 h-12 w-full rounded-lg border px-3.5 text-sm transition-all outline-none focus-visible:ring-4"
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-sm font-semibold"
                htmlFor="login-password"
              >
                {t("password")}
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="focus-visible:border-primary focus-visible:ring-primary/20 bg-background border-border/80 placeholder:text-muted-foreground/60 h-12 w-full rounded-lg border px-3.5 text-sm transition-all outline-none focus-visible:ring-4"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="h-12 w-full gap-2 rounded-lg text-base font-bold"
            >
              {loading ? t("loggingIn") : t("logIn")}
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden />}
            </Button>
          </form>

          <div className="text-muted-foreground my-5 flex items-center gap-3 text-xs">
            <span className="bg-border h-px flex-1" aria-hidden />
            {t("or")}
            <span className="bg-border h-px flex-1" aria-hidden />
          </div>

          <Button
            variant="outline"
            className="border-border/80 hover:bg-muted/50 h-12 w-full gap-3 rounded-lg text-sm font-semibold"
            onClick={() => signIn("google", { callbackUrl: "/frameworks" })}
          >
            <GoogleIcon className="h-5 w-5" />
            Continue with Google
          </Button>

          <p className="text-muted-foreground mt-5 text-center text-sm">
            {t("newHere")}{" "}
            <Link
              href="/signup"
              className="text-primary font-bold hover:underline"
            >
              {t("createOne")}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

function LoginMetric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
      <p className="text-lg font-extrabold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[10px] text-white/50">{label}</p>
    </div>
  );
}

function LoginBenefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
      {children}
    </li>
  );
}

export function LoginClient() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
