import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import type { BetterAuthUser } from "@/lib/session";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import LoginClient from "./login-client";

export default async function LoginPage() {
  const cookieStore = await cookies();
  const result = await auth.api.getSession({
    headers: new Headers({ cookie: cookieStore.toString() }),
  });
  const rawUser = result?.user;
  // Better Auth v1.7.3 types don't include our custom DB columns
  // (role, orgId, locale). Cast via BetterAuthUser interface.
  const user = rawUser as BetterAuthUser | null;
  const locale = await getLocale();

  if (user) {
    redirect({
      href: homePathForRole(user.role as import("@prisma/client").Role),
      locale,
    });
  }

  return <LoginClient />;
}
