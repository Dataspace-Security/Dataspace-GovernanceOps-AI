import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale, getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers/Providers";
import { ThemeLayoutSwitcher } from "@/components/ThemeLayoutSwitcher";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { AppChrome } from "@/components/AppChrome";
import {
  COMPANY_URL,
  LEGAL_NAME,
  REGISTERED_ADDRESS,
  STREET_ADDRESS,
  SUPPORT_EMAIL,
} from "@/lib/company";
import "../globals.css";

const THEMES = ["light", "dark", "contrast", "corporate", "calm"];
const LAYOUTS = ["cards", "list", "magazine", "focus"];

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_DESCRIPTION =
  "AI-powered, multi-framework governance, risk & compliance — assess, remediate and train across DPDP, SEBI, ISO 27001, and CSCRF.";
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const brand = "Dataspace GovernanceOps AI";
  const title = brand;
  const base = SITE_URL;
  return {
    metadataBase: new URL(base),
    title: { default: title, template: `%s · ${brand}` },
    description: SITE_DESCRIPTION,
    icons: {
      icon: [{ url: "/favicon.ico" }],
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      type: "website",
      siteName: brand,
      title,
      description: SITE_DESCRIPTION,
      url: base,
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
      locale,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: SITE_DESCRIPTION,
      images: ["/opengraph-image.png"],
    },
    // No site-wide canonical: each page declares its own. A canonical here
    // would point every route at the home page and de-index the rest.
    robots: { index: true, follow: true },
    applicationName: brand,
    category: "technology",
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
  const messages = await getMessages();

  // Read the saved appearance from cookies so the server renders the correct
  // theme/layout on <html> — no flash, and no client bootstrap <script>.
  const cookieStore = await cookies();
  const themeCookie = cookieStore.get("dpdp-theme")?.value;
  const layoutCookie = cookieStore.get("dpdp-layout")?.value;
  // Cheap signed-in hint (no DB call): decides whether shared URLs such as
  // /frameworks get the workspace shell or the public site chrome.
  const signedIn =
    cookieStore.has("better-auth.session_token") ||
    cookieStore.has("__Secure-better-auth.session_token");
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
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "Dataspace GovernanceOps AI",
              legalName: LEGAL_NAME,
              url: SITE_URL,
              email: SUPPORT_EMAIL,
              parentOrganization: {
                "@type": "Organization",
                name: LEGAL_NAME,
                url: COMPANY_URL,
              },
              address: {
                "@type": "PostalAddress",
                streetAddress: STREET_ADDRESS,
                addressLocality: REGISTERED_ADDRESS.city,
                addressRegion: REGISTERED_ADDRESS.state,
                postalCode: REGISTERED_ADDRESS.postalCode,
                addressCountry: REGISTERED_ADDRESS.country,
              },
              logo: {
                "@type": "ImageObject",
                url: `${SITE_URL}/dss-logo-white.png`,
                width: 64,
                height: 64,
              },
              description: SITE_DESCRIPTION,
              sameAs: [COMPANY_URL],
            }),
          }}
        />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <RootErrorBoundary>
              <AppChrome signedIn={signedIn}>{children}</AppChrome>
            </RootErrorBoundary>
            <ThemeLayoutSwitcher />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
