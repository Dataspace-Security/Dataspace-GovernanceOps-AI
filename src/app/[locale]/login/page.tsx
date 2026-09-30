import { getCurrentUser } from "@/lib/session";
import { redirect } from "@/i18n/navigation";
import { resolveLanding } from "@/lib/auth-landing";
import { getLocale } from "next-intl/server";
import { AuthFlow } from "@/components/auth/AuthFlow";
import { AuthShell } from "@/components/auth/AuthShell";

/**
 * Single entry point for sign-in, sign-up, invitation acceptance and first-login
 * onboarding. A signed-in user who can already enter a workspace is sent
 * straight to it (hierarchy-aware); anyone else continues in the flow.
 */
export default async function LoginPage() {
  const user = await getCurrentUser();
  const locale = await getLocale();

  const landing = user ? await resolveLanding(user.id) : null;
  if (landing?.kind === "go") {
    redirect({ href: landing.path, locale });
  }

  const initial =
    user && landing
      ? { email: user.email, name: user.name ?? null, landing }
      : null;

  return (
    <AuthShell>
      <AuthFlow locale={locale} initial={initial} />
    </AuthShell>
  );
}
