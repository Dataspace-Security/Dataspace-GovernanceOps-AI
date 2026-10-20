import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import {
  CalendarCheck,
  ExternalLink,
  Handshake,
  LifeBuoy,
  MapPin,
} from "lucide-react";
import { HomeMotion } from "@/components/landing/home";
import { FaqSection } from "@/components/landing/site/site-ui";
import {
  BRAND_NAME,
  CERTIFICATIONS,
  LEGAL_NAME,
  MAPS_URL,
  PRODUCT_NAME,
  REGISTERED_ADDRESS,
  RESPONSE_TIME,
  STREET_ADDRESS,
  SUPPORT_EMAIL,
} from "@/lib/company";
import { breadcrumbLd, faqLd, jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";
import { ContactForm, type EnquiryType } from "./ContactForm";
import "../../landing.css";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/contact",
    title: `Contact & Book a Demo — Talk to a Compliance Specialist | ${PRODUCT_NAME}`,
    description:
      "Book a 30-minute demo of Dataspace GovernanceOps AI for DPDP Act 2023, SEBI CSCRF and ISO/IEC 27001:2022, or contact sales, support and partnerships. Kolkata, India.",
  });
}

const EXPECT = [
  "A 30-minute walkthrough of the frameworks that apply to you",
  "A snapshot of your likely readiness gaps",
  "Pricing for your team size and framework add-ons",
] as const;

const FAQS = [
  {
    q: "How quickly will you respond?",
    a: `Our team replies ${RESPONSE_TIME}. For demo and sales requests we include suggested demo slots.`,
  },
  {
    q: "How long is a demo?",
    a: "About 30 minutes, tailored to the frameworks you select — DPDP Act 2023, SEBI CSCRF, ISO/IEC 27001:2022 or a combination.",
  },
  {
    q: "What happens to the details I share?",
    a: "They are used only to respond to your enquiry, handled under our Privacy Policy, and never used to train AI models.",
  },
] as const;

const PRESETS: Record<string, string> = {
  "security-pack":
    "Please share your security pack (DPA, sub-processor list and VAPT summary) for our vendor due-diligence review.",
};

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const typeParam = typeof sp.type === "string" ? sp.type : "";
  const initialType: EnquiryType = (
    ["demo", "sales", "support", "partnership"] as const
  ).includes(typeParam as EnquiryType)
    ? (typeParam as EnquiryType)
    : "demo";
  const topic = typeof sp.topic === "string" ? sp.topic : "";

  const contactLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${PRODUCT_NAME}`,
    url: `${SITE_URL}/${locale}/contact`,
    mainEntity: {
      "@type": "Organization",
      name: LEGAL_NAME,
      email: SUPPORT_EMAIL,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "sales",
          email: SUPPORT_EMAIL,
          areaServed: "IN",
          availableLanguage: ["English", "Hindi"],
        },
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: SUPPORT_EMAIL,
          areaServed: "IN",
          availableLanguage: ["English", "Hindi"],
        },
      ],
      address: {
        "@type": "PostalAddress",
        streetAddress: STREET_ADDRESS,
        addressLocality: REGISTERED_ADDRESS.city,
        addressRegion: REGISTERED_ADDRESS.state,
        postalCode: REGISTERED_ADDRESS.postalCode,
        addressCountry: "IN",
      },
    },
  };

  return (
    <div className="lp sp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(contactLd)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(faqLd(FAQS))}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd(locale, [
            { name: "Home", path: "/" },
            { name: "Contact", path: "/contact" },
          ]),
        )}
      />
      <HomeMotion />

      <section className="sp-fhero sp-contact">
        <span className="sp-hero__glow" aria-hidden="true" />
        <div className="wrap sp-contact__in">
          <div>
            <p className="eyebrow an">Contact</p>
            <h1 className="sp-hero__h an">
              Talk to a <em>compliance specialist</em>
            </h1>
            <p className="lede an">
              Whether you are starting with the DPDP Act 2023 or running SEBI
              CSCRF and ISO 27001 together, our team will show you how{" "}
              {PRODUCT_NAME} fits your programme.
            </p>

            <div className="sp-expect an">
              <p className="eyebrow">What to expect</p>
              <ol>
                {EXPECT.map((e, i) => (
                  <li key={e}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    {e}
                  </li>
                ))}
              </ol>
            </div>

            <ul className="sp-channels an">
              <li>
                <CalendarCheck size={18} aria-hidden="true" />
                <b>Sales &amp; demos</b>
                <span>Use the form — we reply {RESPONSE_TIME}</span>
              </li>
              <li>
                <LifeBuoy size={18} aria-hidden="true" />
                <b>Support</b>
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </li>
              <li>
                <Handshake size={18} aria-hidden="true" />
                <b>Partnerships</b>
                <span>Choose “Partnership” in the form</span>
              </li>
            </ul>

            <div className="sp-office an">
              <MapPin size={18} aria-hidden="true" />
              <address>
                <b>{LEGAL_NAME}</b>
                <br />
                {REGISTERED_ADDRESS.line1}
                <br />
                {REGISTERED_ADDRESS.line2}, {REGISTERED_ADDRESS.city}{" "}
                {REGISTERED_ADDRESS.postalCode}
                <br />
                <small>
                  {BRAND_NAME} · {CERTIFICATIONS.join(" & ")} certified
                </small>
              </address>
              <a href={MAPS_URL} target="_blank" rel="noopener noreferrer">
                Get directions
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="an">
            <ContactForm
              initialType={initialType}
              initialMessage={PRESETS[topic] ?? ""}
            />
          </div>
        </div>
      </section>

      <FaqSection
        eyebrow="Before you write"
        title="Common questions"
        faqs={FAQS}
        name="contact-faq"
      />
    </div>
  );
}
