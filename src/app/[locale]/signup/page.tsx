import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import { getLocale } from "next-intl/server";
import { SignupClient } from "./signup-client";

export default async function SignupPage() {
  const session = await auth();
  const locale = await getLocale();

  if (session?.user) {
    redirect({ href: homePathForRole(session.user.role), locale });
  }

  return <SignupClient />;
}
