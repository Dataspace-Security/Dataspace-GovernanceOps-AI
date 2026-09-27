import { getCurrentUser } from "@/lib/session";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import { getLocale } from "next-intl/server";
import { SignupClient } from "./signup-client";

export default async function SignupPage() {
  const user = await getCurrentUser();
  const locale = await getLocale();

  if (user) {
    redirect({ href: homePathForRole(user.role), locale });
  }

  return <SignupClient />;
}
