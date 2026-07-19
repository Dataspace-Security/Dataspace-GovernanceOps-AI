"use client";

import { Suspense, useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { homePathForRole } from "@/lib/utils";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, Card, Section } from "@/components/ui";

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
            className="w-full"
            onClick={() => signIn("google", { callbackUrl: "/frameworks" })}
          >
            {t("continueGoogle")}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() =>
              signIn("microsoft-entra-id", { callbackUrl: "/frameworks" })
            }
          >
            {t("continueMicrosoft")}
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
