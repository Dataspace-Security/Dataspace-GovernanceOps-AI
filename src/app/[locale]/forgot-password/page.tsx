import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordClient } from "./forgot-password-client";

type PageProps = {
  searchParams: Promise<{ email?: string }>;
};

/** OTP-based password reset; shares the auth frame with /login. */
export default async function ForgotPasswordPage({ searchParams }: PageProps) {
  const { email } = await searchParams;
  return (
    <AuthShell>
      <ForgotPasswordClient initialEmail={email ?? ""} />
    </AuthShell>
  );
}
