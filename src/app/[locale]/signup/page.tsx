import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import { SignupClient } from "./signup-client";

export default async function SignupPage() {
  const session = await auth();

  if (session?.user) {
    redirect(homePathForRole(session.user.role));
  }

  return <SignupClient />;
}
