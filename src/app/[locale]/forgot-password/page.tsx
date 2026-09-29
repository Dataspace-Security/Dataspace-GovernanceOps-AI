import { ForgotPasswordClient } from "./forgot-password-client";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ mode?: string }>;
};

export default async function ForgotPasswordPage({
  params,
  searchParams,
}: PageProps) {
  const sp = await searchParams;
  const mode = (sp?.mode === "reset" ? "reset" : "request") as
    "request" | "reset";

  return <ForgotPasswordClient initialMode={mode} />;
}
