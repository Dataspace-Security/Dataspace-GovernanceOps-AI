import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";
import { roleRank, hasRole } from "@/lib/utils";

export { hasRole };

export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

/** Redirects to the localized login page if not signed in. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    const locale = await getLocale();
    redirect(`/${locale}/login`);
  }
  return user;
}

/** Redirects unless the signed-in user meets the minimum role. */
export async function requireRole(min: Role) {
  const user = await requireUser();
  if (roleRank[user.role] < roleRank[min]) {
    const locale = await getLocale();
    redirect(`/${locale}/dashboard`);
  }
  return user;
}
