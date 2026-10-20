import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import {
  FAQS,
  HomeConsultant,
  HomeCrosswalk,
  HomeCta,
  HomeFaq,
  HomeHero,
  HomeHowItWorks,
  HomeIndustries,
  HomeIntegrations,
  HomeMotion,
  HomePlans,
  HomePreview,
  HomeProducts,
  HomeSolutions,
  HomeStats,
  HomeTrust,
  HomeVoices,
} from "@/components/landing/home";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { PLAN_PRODUCTS } from "@/lib/plan-catalog";
import { LEGAL_NAME, PRODUCT_NAME } from "@/lib/company";
import { routing } from "@/i18n/routing";
import "../landing.css";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const TITLE =
  "DPDP, SEBI CSCRF & ISO 27001 Compliance Software | Dataspace GovernanceOps AI";
const DESCRIPTION =
  "AI-powered multi-framework GRC for Indian enterprises. Assess, remediate and report on the DPDP Act 2023, SEBI CSCRF and ISO 27001 from one answer set — with an AI compliance consultant and audit-ready reports.";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const url = `${SITE_URL}/${locale}`;
  return {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    keywords: [
      "DPDP Act compliance software",
      "DPDP Act 2023",
      "SEBI CSCRF compliance",
      "SEBI cyber security and cyber resilience framework",
      "ISO 27001 compliance software",
      "GRC platform India",
      "AI compliance consultant",
      "data protection compliance India",
      "Cyber Capability Index",
    ],
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(
          routing.locales.map((l) => [l, `${SITE_URL}/${l}`]),
        ),
        "x-default": `${SITE_URL}/${routing.defaultLocale}`,
      },
    },
    openGraph: {
      type: "website",
      url,
      title: TITLE,
      description: DESCRIPTION,
      siteName: PRODUCT_NAME,
      locale: locale === "hi" ? "hi_IN" : "en_IN",
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: PRODUCT_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      images: ["/opengraph-image.png"],
    },
  };
}

/** Serialise JSON-LD safely (Next.js guidance: escape `<`). */
const ld = (data: unknown) => ({
  __html: JSON.stringify(data).replace(/</g, "\\u003c"),
});

const TOTAL_CONTROLS = FRAMEWORK_PRODUCTS.reduce((n, p) => n + p.controls, 0);

/**
 * Marketing home page.
 *
 * Server-rendered so every heading, paragraph and FAQ answer is in the
 * initial HTML for search engines. Client islands: HomeMotion (scroll
 * reveals, counters), the hero orbit (lazy three.js backdrop) and the role
 * switcher in HomeSolutions (Framer Motion). All layout lives in landing.css,
 * scoped under `.lp`.
 *
 * Content is never hidden behind JavaScript: entrance animations are pure CSS
 * and scroll reveals carry a CSS failsafe. See MOTION SAFETY in landing.css.
 */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const url = `${SITE_URL}/${locale}`;

  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: PRODUCT_NAME,
    url,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Governance, Risk and Compliance (GRC)",
    operatingSystem: "Web",
    inLanguage: ["en-IN", "hi-IN"],
    description: DESCRIPTION,
    image: `${SITE_URL}/opengraph-image.png`,
    featureList: [
      "DPDP Act 2023 compliance suite",
      "SEBI CSCRF compliance suite with Cyber Capability Index",
      "ISO/IEC 27001:2022 compliance suite",
      `Multi-framework crosswalk across ${TOTAL_CONTROLS} controls`,
      "AI compliance consultant",
      "Audit-ready reports in PDF, Excel and ZIP",
    ],
    offers: PLAN_PRODUCTS.filter((p) => p.priceMonthly > 0).map((p) => ({
      "@type": "Offer",
      name: `${p.name} plan`,
      price: p.priceMonthly,
      priceCurrency: "INR",
      category: "subscription",
      url: `${SITE_URL}/${locale}/pricing`,
    })),
    publisher: { "@type": "Organization", name: LEGAL_NAME, url: SITE_URL },
  };

  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: PRODUCT_NAME,
    url,
    inLanguage: locale === "hi" ? "hi-IN" : "en-IN",
    publisher: { "@type": "Organization", name: LEGAL_NAME },
  };

  return (
    <div className="lp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={ld(software)}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={ld(faq)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={ld(website)}
      />
      <HomeMotion />
      <HomeHero />
      <HomeIndustries />
      <HomeStats />
      <HomeSolutions />
      <HomePreview />
      <HomeProducts />
      <HomeCrosswalk />
      <HomeConsultant />
      <HomeIntegrations />
      <HomeHowItWorks />
      <HomeTrust />
      <HomeVoices />
      <HomePlans />
      <HomeFaq />
      <HomeCta />
    </div>
  );
}
