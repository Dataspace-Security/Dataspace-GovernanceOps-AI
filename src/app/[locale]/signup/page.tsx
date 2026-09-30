import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

/** Legacy URL — sign-up now lives in the unified /login flow. */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const locale = await getLocale();
  const { email } = await searchParams;
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  redirect({ href: `/login${query}`, locale });
}
