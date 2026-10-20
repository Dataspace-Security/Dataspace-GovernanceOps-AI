import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, PlayCircle, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { HomeMotion } from "@/components/landing/home";
import { SuiteMockup } from "@/components/landing/home/home-suites";
import {
  Breadcrumb,
  CtaBand,
  FaqSection,
  SectionHead,
} from "@/components/landing/site/site-ui";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import {
  getLiveFramework,
  LIVE_FRAMEWORKS,
  type LiveFramework,
} from "@/lib/framework-content";
import { routing } from "@/i18n/routing";
import { LEGAL_NAME, PRODUCT_NAME } from "@/lib/company";
import { breadcrumbLd, faqLd, jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";
import "../../../landing.css";

type Params = Promise<{ locale: string; slug: string }>;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    LIVE_FRAMEWORKS.map((f) => ({ locale, slug: f.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const fw = getLiveFramework(slug);
  if (!fw) return {};
  return pageMetadata({
    locale,
    path: `/frameworks/${fw.slug}`,
    title: `${fw.detail.title} — Compliance Software | ${PRODUCT_NAME}`,
    description: fw.detail.metaDescription,
  });
}

const INK = { dp: "var(--bri)", se: "var(--sei)", is: "var(--isi)" } as const;

function offer(fw: LiveFramework) {
  const p = FRAMEWORK_PRODUCTS.find((x) => x.key === fw.key);
  return {
    name: p?.name ?? fw.detail.title,
    controls: p?.controls ?? 0,
    included: Boolean(p?.planGranted),
    price: p && !p.planGranted ? p.priceInr : 0,
    trialDays: p?.trialDays ?? 0,
  };
}

export default async function FrameworkDetailPage({
  params,
}: {
  params: Params;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const fw = getLiveFramework(slug);
  if (!fw) notFound();

  const o = offer(fw);
  const d = fw.detail;
  const others = LIVE_FRAMEWORKS.filter((f) => f.slug !== fw.slug);
  const [titleLead, titleTail] = d.title.endsWith("Compliance Suite")
    ? [d.title.replace(/\s*Compliance Suite$/, ""), "Compliance Suite"]
    : [d.title, ""];
  const primary = o.included
    ? { label: "Start Assessment", href: "/signup" }
    : { label: `Start ${o.trialDays}-day trial`, href: "/signup" };

  const product = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${PRODUCT_NAME} — ${d.title}`,
    url: `${SITE_URL}/${locale}/frameworks/${fw.slug}`,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Governance, Risk and Compliance (GRC)",
    operatingSystem: "Web",
    description: d.metaDescription,
    featureList: d.modules.map((m) => m.name),
    publisher: { "@type": "Organization", name: LEGAL_NAME },
    ...(o.included
      ? {}
      : {
          offers: {
            "@type": "Offer",
            price: o.price,
            priceCurrency: "INR",
            category: "subscription",
          },
        }),
  };

  return (
    <div
      className="lp sp"
      style={{ "--c": `var(--${fw.tone})` } as React.CSSProperties}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(product)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(faqLd(d.faqs))}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd(locale, [
            { name: "Home", path: "/" },
            { name: "Framework library", path: "/frameworks" },
            { name: o.name, path: `/frameworks/${fw.slug}` },
          ]),
        )}
      />
      <HomeMotion />

      {/* HERO */}
      <section className="sp-fhero">
        <span className="sp-hero__glow" aria-hidden="true" />
        <div className="wrap sp-fhero__in">
          <div>
            <Breadcrumb
              items={[
                { label: "Framework library", href: "/frameworks" },
                { label: o.name },
              ]}
            />
            <p className="sp-fhero__badges an">
              <span className="sp-badge sp-badge--live">
                <i aria-hidden="true" />
                Live
              </span>
              <span
                className="sp-badge"
                style={{
                  background: `var(--${fw.tone}s)`,
                  color: INK[fw.tone],
                }}
              >
                {fw.category}
              </span>
            </p>
            <h1 className="sp-hero__h an">
              {titleLead} {titleTail && <em>{titleTail}</em>}
            </h1>
            <p className="lede an">{d.intro}</p>
            <div className="sp-fhero__cta an">
              <Link className="btn btn--primary" href={primary.href}>
                {primary.label}
                <ArrowRight className="arrow" size={16} aria-hidden="true" />
              </Link>
              <Link className="btn btn--outline" href="/contact">
                <PlayCircle size={16} aria-hidden="true" />
                Book Demo
              </Link>
            </div>
            <dl className="sp-facts an">
              <div>
                <dt>Controls</dt>
                <dd>{o.controls}</dd>
              </div>
              <div>
                <dt>Typical readiness</dt>
                <dd>{fw.readiness}</dd>
              </div>
              <div>
                <dt>Pricing</dt>
                <dd>
                  {o.included
                    ? "Every plan"
                    : `₹${o.price.toLocaleString("en-IN")}/yr`}
                </dd>
              </div>
              <div>
                <dt>Languages</dt>
                <dd>EN · हिन्दी</dd>
              </div>
            </dl>
          </div>
          <div className="sp-fhero__mock hv-mock-on an">
            <SuiteMockup suite={{ key: fw.key }} />
            <p className="sp-fhero__ai" aria-hidden="true">
              <span>
                <Sparkles size={13} />
              </span>
              AI consultant · gaps prioritised
            </p>
          </div>
        </div>
      </section>

      {/* WHO MUST COMPLY */}
      <section className="band-pad">
        <div className="wrap sp-split sp-split--top">
          <div>
            <p className="eyebrow rv">Who must comply</p>
            <h2 className="title rv d1">{d.who.heading}</h2>
            <p className="lede rv d2">{d.who.lede}</p>
          </div>
          <ul className="sp-roles">
            {d.who.roles.map((r, i) => (
              <li key={r.title} className={`rv d${i + 1}`}>
                <span className="sp-roles__no">{i + 1}</span>
                <div>
                  <h3>{r.title}</h3>
                  <p>{r.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* WHAT'S INSIDE */}
      <section className="band-pad soft">
        <div className="wrap">
          <SectionHead
            eyebrow="What's inside"
            title={
              <>
                Everything in one suite, <em>on one evidence base</em>
              </>
            }
            lede={d.modulesLede}
          />
          <ul className="sp-modgrid">
            {d.modules.map((m, i) => (
              <li key={m.name} className={`rv d${i % 3}`}>
                <span className="sp-modgrid__no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{m.name}</h3>
                <p>{m.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* PATH TO READINESS */}
      <section className="band-pad">
        <div className="wrap">
          <SectionHead
            center
            eyebrow="Your path to readiness"
            title={
              <>
                From first question <em>to audit pack</em>
              </>
            }
          />
          <ol className="sp-steps">
            {d.steps.map((s, i) => (
              <li key={s.name} className={`rv d${i}`}>
                <span className="sp-steps__no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* WHY IT MATTERS + ALSO MAPPED */}
      <section className="band-pad soft">
        <div className="wrap sp-why">
          <div className="sp-why__stat rv">
            <p className="eyebrow">Why it matters</p>
            <b>{d.stat.value}</b>
            <h2>{d.stat.label}</h2>
            <p>{d.stat.body}</p>
          </div>
          <div className="sp-why__also rv d1">
            <p className="eyebrow">Also mapped to</p>
            <h2 className="title">
              Your {o.name} evidence counts toward other frameworks
            </h2>
            <ul>
              {others.map((f) => {
                const p = offer(f);
                return (
                  <li key={f.slug}>
                    <Link href={`/frameworks/${f.slug}`}>
                      <span
                        className="sp-fw__code"
                        style={{
                          background: `var(--${f.tone}s)`,
                          color: INK[f.tone],
                        }}
                      >
                        {f.code}
                      </span>
                      <span>
                        <b>{p.name}</b>
                        <small>
                          {p.controls} controls · {f.category}
                        </small>
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <FaqSection
        title={`${o.name} suite — questions`}
        faqs={d.faqs}
        name={`faq-${fw.slug}`}
        soft={false}
      />

      <CtaBand
        title={d.ctaTitle}
        body={d.ctaBody}
        primary={primary}
        secondary={{ label: "Book Demo", href: "/contact" }}
      />
    </div>
  );
}
