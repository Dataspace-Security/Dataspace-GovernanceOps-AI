import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import { getLocale } from "next-intl/server";
import { LoginClient } from "./login-client";

export default async function LoginPage() {
  const session = await auth();
  const locale = await getLocale();

  if (session?.user) {
    redirect({ href: homePathForRole(session.user.role), locale });
  }

  return <LoginClient />;
}
