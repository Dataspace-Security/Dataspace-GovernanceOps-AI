import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

/** Legacy URL — OTP verification is now a step of the unified /login flow. */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const locale = await getLocale();
  const { email } = await searchParams;
  const query = email ? `?step=otp&email=${encodeURIComponent(email)}` : "";
  redirect({ href: `/login${query}`, locale });
}
