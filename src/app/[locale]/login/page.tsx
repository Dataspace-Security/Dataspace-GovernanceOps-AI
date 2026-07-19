"use client";

import { Suspense, useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { homePathForRole } from "@/lib/utils";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, Card, Section } from "@/components/ui";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function MicrosoftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 0h11.5v11.5H0z" fill="#F25022" />
      <path d="M12.5 0H24v11.5H12.5z" fill="#00A4EF" />
      <path d="M0 12.5h11.5V24H0z" fill="#7FBA00" />
      <path d="M12.5 12.5H24V24H12.5z" fill="#FFB900" />
    </svg>
  );
}

function LoginInner() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const params = useSearchParams();
  const verified = params.get("verified");
  // Prefill from ?email= (e.g. redirected here from signup when the account
  // already exists) so the user only needs to enter their password.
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
    // Land on the right home for the signed-in role — consultants go to their
    // workspace, everyone else to the framework launcher (S43).
    const session = await getSession();
    router.push(homePathForRole(session?.user?.role));
    router.refresh();
  }

  return (
    <Section>
      <Card className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">{t("loginTitle")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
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
              className="focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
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
              className="focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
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
            className="w-full gap-3"
            onClick={() => signIn("google", { callbackUrl: "/frameworks" })}
          >
            <GoogleIcon className="h-5 w-5" />
            Continue with Google
          </Button>
          <Button
            variant="outline"
            className="w-full gap-3"
            onClick={() =>
              signIn("microsoft-entra-id", { callbackUrl: "/frameworks" })
            }
          >
            <MicrosoftIcon className="h-5 w-5" />
            Continue with Microsoft
          </Button>
        </div>

        <p className="text-muted-foreground mt-6 text-center text-sm">
          {t("newHere")}{" "}
          <Link href="/signup" className="text-primary font-medium">
            {t("createOne")}
          </Link>
        </p>
      </Card>
    </Section>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
