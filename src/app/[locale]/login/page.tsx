import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { homePathForRole } from "@/lib/utils";
import { LoginClient } from "./login-client";

export default async function LoginPage() {
  const session = await auth();
  
  if (session?.user) {
    redirect(homePathForRole(session.user.role));
  }

  return <LoginClient />;
}
