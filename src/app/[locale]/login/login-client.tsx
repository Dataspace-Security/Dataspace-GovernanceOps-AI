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

function MicrosoftIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M0 0h11.5v11.5H0z" fill="#F25022" />
      <path d="M12.5 0H24v11.5H12.5z" fill="#00A4EF" />
      <path d="M0 12.5h11.5V24H0z" fill="#7FBA00" />
      <path d="M12.5 12.5H24V24H12.5z" fill="#FFB900" />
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
    <div className="bg-background flex min-h-screen">
      {/* Left: Form */}
      <div className="flex w-full flex-col justify-center px-6 py-12 sm:px-12 lg:w-1/2 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <Link href="/" className="mb-10 inline-block">
            <BrandLogo height={40} width={180} />
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t("loginTitle")}
          </h1>
          <p className="text-muted-foreground mt-2 text-base">
            {t("loginSubtitle")}
          </p>

          {verified === "success" && (
            <p className="bg-success/15 text-success mt-4 rounded-md px-3 py-2 text-sm">
              {t("verifiedSuccess")}
            </p>
          )}
          {verified === "expired" && (
            <p className="bg-danger/15 text-danger mt-4 rounded-md px-3 py-2 text-sm">
              {t("verifiedExpired")}
            </p>
          )}
          {verified === "invalid" && (
            <p className="bg-danger/15 text-danger mt-4 rounded-md px-3 py-2 text-sm">
              {t("verifiedInvalid")}
            </p>
          )}
          {authError && (
            <p className="bg-danger/15 text-danger mt-4 rounded-md px-3 py-2 text-sm">
              {t(AUTH_ERROR_MESSAGES[authError] ?? "errorGeneric")}
            </p>
          )}

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="email">
                {t("email")}
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="focus-visible:border-primary focus-visible:ring-primary/20 bg-background border-border/80 w-full rounded-lg border px-4 py-3 text-sm transition-all outline-none focus-visible:ring-4"
              />
            </div>
            <div>
              <label
                className="mb-1 block text-sm font-medium"
                htmlFor="password"
              >
                {t("password")}
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="focus-visible:border-primary focus-visible:ring-primary/20 bg-background border-border/80 w-full rounded-lg border px-4 py-3 text-sm transition-all outline-none focus-visible:ring-4"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="mt-2 h-12 w-full rounded-lg text-base font-bold"
            >
              {loading ? t("loggingIn") : t("logIn")}
            </Button>
          </form>

          <div className="text-muted-foreground my-6 flex items-center gap-3 text-xs">
            <span className="bg-border h-px flex-1" />
            {t("or")}
            <span className="bg-border h-px flex-1" />
          </div>

          <div className="space-y-2">
            <Button
              variant="outline"
              className="border-border/80 hover:bg-muted/50 h-12 w-full gap-3 rounded-lg text-base font-semibold"
              onClick={() => signIn("google", { callbackUrl: "/frameworks" })}
            >
              <GoogleIcon className="h-5 w-5" />
              Continue with Google
            </Button>
          </div>

          <p className="text-muted-foreground mt-6 text-center text-sm">
            {t("newHere")}{" "}
            <Link
              href="/signup"
              className="text-primary font-bold hover:underline"
            >
              {t("createOne")}
            </Link>
          </p>
        </div>
      </div>

      {/* Right: Branding Panel */}
      <div className="bg-primary/5 border-border/50 relative hidden w-1/2 flex-col items-center justify-center overflow-hidden border-l lg:flex">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, var(--primary) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="bg-primary/20 absolute top-[-10%] right-[-10%] h-[40vw] w-[40vw] rounded-full blur-[120px]" />
        <div className="bg-accent/20 absolute bottom-[-10%] left-[-10%] h-[30vw] w-[30vw] rounded-full blur-[100px]" />

        <div className="relative z-10 max-w-lg p-12 text-center">
          <div className="bg-primary/10 text-primary mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold shadow-sm">
            Welcome Back to
          </div>
          <h2 className="text-foreground mb-4 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
            Dataspace <span className="text-primary">GovernanceOps AI</span>
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Log in to continue managing compliance, assessing risk, and scaling
            your security posture seamlessly.
          </p>
        </div>
      </div>
    </div>
  );
}

export function LoginClient() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
