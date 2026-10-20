import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import {
  ArrowRight,
  ExternalLink,
  Mail,
  MapPin,
  Quote,
  ShieldCheck,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { HomeMotion } from "@/components/landing/home";
import { PageHero, SectionHead } from "@/components/landing/site/site-ui";
import {
  BRAND_NAME,
  CERTIFICATIONS,
  COMPANY_URL,
  LEGAL_NAME,
  MAPS_URL,
  ORGANIZATIONS_SERVED,
  PRODUCT_NAME,
  REGISTERED_ADDRESS,
  STREET_ADDRESS,
  SUPPORT_EMAIL,
  YEARS_EXPERIENCE,
} from "@/lib/company";
import { breadcrumbLd, jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";
import "../../landing.css";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/about",
    title: `About — Compliance Software Built by Practitioners | ${PRODUCT_NAME}`,
    description:
      "Dataspace GovernanceOps AI is built and operated by Dataspace Security, a Kolkata-based cybersecurity and compliance consulting firm — VAPT, DPDP Act, ISO 27001, SOC and configuration review, turned into a platform.",
  });
}

const PRACTICE = [
  {
    name: "VAPT",
    what: "Vulnerability assessment and penetration testing across web, mobile, thick-client and infrastructure.",
    product:
      "VAPT registers, finding-to-control mapping and retest tracking for SEBI CSCRF.",
  },
  {
    name: "DPDP Act compliance",
    what: "Gap assessments, RoPA, DPIAs, consent design and breach-response readiness for Data Fiduciaries.",
    product:
      "The DPDP suite: registers, data-principal request portal and statutory SLA clocks.",
  },
  {
    name: "ISO 27001 / ISMS",
    what: "ISMS design, Statement of Applicability, risk treatment and certification support.",
    product:
      "SoA with per-control justification, CAPA workflow and Stage 1 → Stage 2 tracking.",
  },
  {
    name: "SOC deployment",
    what: "Security operations set-up, monitoring use cases and incident response playbooks.",
    product:
      "Continuous monitoring signals and incident registers with escalation.",
  },
  {
    name: "Configuration review",
    what: "Hardening reviews of cloud, network and endpoint configurations against benchmarks.",
    product:
      "Evidence requirements and connector checks that keep controls verifiable.",
  },
] as const;

const SECTORS = [
  "Capital markets",
  "Financial services",
  "Jewellery & retail",
  "Healthcare",
  "SaaS & IT/ITES",
] as const;

const PRINCIPLES = [
  {
    t: "Evidence over assertions",
    d: "Every readiness score traces back to a control, and every control to evidence an auditor can open.",
  },
  {
    t: "India-first, globally mapped",
    d: "Built around Indian regulation, crosswalked to international standards so one answer serves both.",
  },
  {
    t: "AI with human approval",
    d: "The AI consultant drafts plans and policies; your people review and approve what is recorded.",
  },
  {
    t: "Privacy by design",
    d: "Region-pinned data, encryption throughout, and customer data never used to train AI models.",
  },
] as const;

const JOURNEY = [
  {
    t: "Founded in Kolkata",
    d: "Dataspace Security starts as an offensive-security consultancy — VAPT, red teaming and code review.",
    c: "var(--br)",
  },
  {
    t: "Compliance & managed security",
    d: "Governance, cloud security and a 24×7 SOC join the practice; ISO/IEC 27001:2022 and ISO 9001 certified.",
    c: "var(--teal)",
  },
  {
    t: "Launched with DPDP",
    d: "Dataspace GovernanceOps AI goes live with the DPDP Act 2023 suite.",
    c: "var(--se)",
  },
  {
    t: "SEBI CSCRF & ISO 27001",
    d: "Two new suites on the same answer set and evidence base.",
    c: "var(--is)",
  },
  {
    t: "A growing framework library",
    d: "More Indian and global frameworks, mapped into the same crosswalk.",
    c: "var(--ok)",
  },
] as const;

export default async function AboutPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const aboutLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `About ${PRODUCT_NAME}`,
    url: `${SITE_URL}/${locale}/about`,
    about: {
      "@type": "Organization",
      name: LEGAL_NAME,
      brand: BRAND_NAME,
      url: COMPANY_URL,
      email: SUPPORT_EMAIL,
      foundingLocation: "Kolkata, India",
      address: {
        "@type": "PostalAddress",
        streetAddress: STREET_ADDRESS,
        addressLocality: REGISTERED_ADDRESS.city,
        addressRegion: REGISTERED_ADDRESS.state,
        postalCode: REGISTERED_ADDRESS.postalCode,
        addressCountry: "IN",
      },
      hasCredential: CERTIFICATIONS.map((name) => ({
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "certification",
        name,
      })),
      knowsAbout: [
        "DPDP Act 2023",
        "SEBI CSCRF",
        "ISO/IEC 27001:2022",
        "VAPT",
        "SOC deployment",
      ],
    },
  };

  return (
    <div className="lp sp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(aboutLd)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd(locale, [
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ]),
        )}
      />
      <HomeMotion />

      <PageHero
        eyebrow="About"
        title={
          <>
            Compliance software built by <em>compliance practitioners</em>
          </>
        }
        lede={`${PRODUCT_NAME} is built and operated by ${BRAND_NAME}, a Kolkata-based cybersecurity and compliance firm with ${YEARS_EXPERIENCE} years of practice. Everything in the platform comes from audits, assessments and remediation work we deliver for regulated clients.`}
      >
        <dl className="sp-stats an">
          <div>
            <dt>Years of practice</dt>
            <dd>{YEARS_EXPERIENCE}</dd>
          </div>
          <div>
            <dt>Organisations secured</dt>
            <dd>{ORGANIZATIONS_SERVED}</dd>
          </div>
          <div>
            <dt>Information security</dt>
            <dd>ISO 27001</dd>
          </div>
          <div>
            <dt>Quality management</dt>
            <dd>ISO 9001</dd>
          </div>
        </dl>
        <div className="sp-brands an">
          <div className="sp-brands__card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="brand-logo-light"
              src="/dss-logo-black.png"
              alt={BRAND_NAME}
              width={150}
              height={40}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="brand-logo-dark"
              src="/dss-logo-white.png"
              alt={BRAND_NAME}
              width={150}
              height={40}
            />
            <small>The firm · consulting &amp; assurance</small>
          </div>
          <span className="sp-brands__arrow" aria-hidden="true">
            <ArrowRight size={20} />
          </span>
          <div className="sp-brands__card">
            <BrandLogo alt={PRODUCT_NAME} height={40} width={170} />
            <small>The platform · Governance. Compliance. AI.</small>
          </div>
        </div>
      </PageHero>

      <section className="band-pad">
        <div className="wrap sp-split">
          <div>
            <p className="eyebrow rv">Why we built it</p>
            <h2 className="title rv d1">
              Spreadsheets were never <em>an audit trail</em>
            </h2>
            <div className="sp-prose rv d2">
              <p>
                {BRAND_NAME} started as an offensive-security consultancy and
                grew into a cyber risk company — services, software and
                operations under one roof, trusted by {ORGANIZATIONS_SERVED}{" "}
                organisations.
              </p>
              <p>
                On every engagement we saw the same pattern: the same control
                questions asked three times for three regulators, evidence
                emailed around in folders, and readiness reported from a
                spreadsheet nobody could trace back to proof.
              </p>
              <p>
                When the DPDP Act 2023 arrived on top of SEBI CSCRF and ISO
                27001 obligations, our clients needed one place to answer once,
                attach evidence once, and show every regulator the same,
                traceable picture.
              </p>
              <p>
                {PRODUCT_NAME} is that place — the method our consultants use in
                the field, turned into a platform your own team can run every
                day.
              </p>
            </div>
          </div>
          <figure className="sp-quote rv d1">
            <Quote size={28} aria-hidden="true" />
            <blockquote>
              We built the platform we wished our clients already had — one
              where every readiness score can be traced to a control, and every
              control to evidence.
            </blockquote>
            <figcaption>Director &amp; CEO, {BRAND_NAME}</figcaption>
          </figure>
        </div>
      </section>

      <section className="band-pad soft">
        <div className="wrap">
          <SectionHead
            eyebrow="Our practice"
            title={
              <>
                Field experience, <em>built into every module</em>
              </>
            }
            lede={`${BRAND_NAME}'s service lines are where the product's controls, questions and evidence requirements come from.`}
          />
          <ul className="sp-practice">
            {PRACTICE.map((s, i) => (
              <li key={s.name} className={`rv d${Math.min(i, 3)}`}>
                <span className="sp-mods__no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{s.name}</h3>
                <p>{s.what}</p>
                <p className="sp-practice__in">
                  <b>In the product:</b> {s.product}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band-pad">
        <div className="wrap sp-split sp-split--top">
          <div>
            <p className="eyebrow rv">Sectors we serve</p>
            <h2 className="title rv d1">
              Built for regulated <em>Indian enterprises</em>
            </h2>
            <p className="lede rv d2">
              Our consulting work spans organisations where an audit finding is
              a regulatory event, not just a to-do.
            </p>
            <ul className="sp-sectors rv d2">
              {SECTORS.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow rv">Principles</p>
            <ul className="sp-principles">
              {PRINCIPLES.map((p, i) => (
                <li key={p.t} className={`rv d${i}`}>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <h3>{p.t}</h3>
                  <p>{p.d}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="sp-journey">
        <div className="wrap">
          <p className="eyebrow rv">Our journey</p>
          <h2 className="title rv d1">
            From consulting practice to a <em>growing framework library</em>
          </h2>
          <ol>
            {JOURNEY.map((j, i) => (
              <li
                key={j.t}
                className={`rv d${i}`}
                style={{ "--c": j.c } as React.CSSProperties}
              >
                <span className="sp-journey__dot" aria-hidden="true" />
                <small>{i === JOURNEY.length - 1 ? "Next" : `0${i + 1}`}</small>
                <h3>{j.t}</h3>
                <p>{j.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band-pad">
        <div className="wrap sp-why">
          <div className="sp-card rv">
            <span className="sp-pillars__ico">
              <MapPin size={18} aria-hidden="true" />
            </span>
            <h2>Kolkata office</h2>
            <address className="sp-address">
              {LEGAL_NAME}
              <br />
              {REGISTERED_ADDRESS.line1}
              <br />
              {REGISTERED_ADDRESS.line2}, {REGISTERED_ADDRESS.city}{" "}
              {REGISTERED_ADDRESS.postalCode}, {REGISTERED_ADDRESS.state}
            </address>
            <a className="sp-mail" href={`mailto:${SUPPORT_EMAIL}`}>
              <Mail size={15} aria-hidden="true" />
              {SUPPORT_EMAIL}
            </a>
            <a
              className="sp-mail"
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPin size={15} aria-hidden="true" />
              Get directions
            </a>
            <a
              className="sp-mail"
              href={COMPANY_URL}
              target="_blank"
              rel="noopener"
            >
              <ExternalLink size={15} aria-hidden="true" />
              dataspacesecurity.com
            </a>
          </div>
          <div className="sp-card sp-card--tint rv d1">
            <h2>See the method in action</h2>
            <p>
              Book a 30-minute walkthrough with a compliance specialist from{" "}
              {BRAND_NAME}.
            </p>
            <div className="sp-fhero__cta">
              <Link className="btn btn--primary" href="/contact">
                Book Demo
                <ArrowRight className="arrow" size={15} aria-hidden="true" />
              </Link>
              <Link className="btn btn--outline" href="/frameworks">
                Explore frameworks
              </Link>
            </div>
            <p className="sp-note">
              Awareness &amp; readiness tooling, not legal advice.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
