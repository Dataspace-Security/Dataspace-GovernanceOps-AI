import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { PRODUCT_NAME } from "@/lib/company";

export const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/**
 * Metadata for a public marketing page: absolute title, description,
 * canonical URL, hreflang alternates (en / hi / x-default), Open Graph and
 * Twitter cards. `path` is the locale-less path, e.g. "/pricing".
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
}: {
  locale: string;
  path: string;
  title: string;
  description: string;
}): Metadata {
  const clean = path === "/" ? "" : path;
  const url = `${SITE_URL}/${locale}${clean}`;
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(
          routing.locales.map((l) => [l, `${SITE_URL}/${l}${clean}`]),
        ),
        "x-default": `${SITE_URL}/${routing.defaultLocale}${clean}`,
      },
    },
    openGraph: {
      type: "website",
      url,
      title,
      description,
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
      title,
      description,
      images: ["/opengraph-image.png"],
    },
  };
}

/** JSON-LD for a `<script type="application/ld+json">`, with `<` escaped. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/** BreadcrumbList JSON-LD for `[{ name, path }]` (locale-less paths). */
export function breadcrumbLd(
  locale: string,
  items: readonly { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}/${locale}${it.path === "/" ? "" : it.path}`,
    })),
  };
}

/** FAQPage JSON-LD. */
export function faqLd(faqs: readonly { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
