import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers/Providers";
import { ThemeLayoutSwitcher } from "@/components/ThemeLayoutSwitcher";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";

const THEMES = ["light", "dark", "contrast", "corporate", "calm"];
const LAYOUTS = ["cards", "list", "magazine", "focus"];
import { AppChrome } from "@/components/AppChrome";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Nav" });
  const brand = t("brand");
  const title = `${brand} — AI-powered multi-framework GRC`;
  const description =
    "AI-powered, multi-framework governance, risk & compliance — assess, remediate and train across DPDP and SEBI.";
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: title, template: `%s · ${brand}` },
    description,
    openGraph: {
      type: "website",
      siteName: brand,
      title,
      description,
      locale,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // Read the saved appearance from cookies so the server renders the correct
  // theme/layout on <html> — no flash, and no client bootstrap <script>.
  const cookieStore = await cookies();
  const themeCookie = cookieStore.get("dpdp-theme")?.value;
  const layoutCookie = cookieStore.get("dpdp-layout")?.value;
  const theme =
    themeCookie && THEMES.includes(themeCookie) ? themeCookie : "light";
  const layout =
    layoutCookie && LAYOUTS.includes(layoutCookie) ? layoutCookie : "cards";

  return (
    <html
      lang={locale}
      data-theme={theme}
      data-layout={layout}
      className={`${inter.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col antialiased">
        <NextIntlClientProvider>
          <Providers>
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <RootErrorBoundary>
              <AppChrome>{children}</AppChrome>
            </RootErrorBoundary>
            <OnboardingGate />
            <ThemeLayoutSwitcher />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
