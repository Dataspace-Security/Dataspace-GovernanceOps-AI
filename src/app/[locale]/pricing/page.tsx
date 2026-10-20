import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import {
  Check,
  FileDown,
  Globe2,
  Languages,
  Lock,
  Minus,
  CalendarClock,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import type { PlanFeatures } from "@/lib/billing";
import { PLAN_PRODUCTS } from "@/lib/plan-catalog";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { LIVE_FRAMEWORKS, ROADMAP_FRAMEWORKS } from "@/lib/framework-content";
import { LEGAL_NAME, PRODUCT_NAME } from "@/lib/company";
import { HomeMotion } from "@/components/landing/home";
import {
  CtaBand,
  FaqSection,
  PageHero,
  SectionHead,
} from "@/components/landing/site/site-ui";
import { breadcrumbLd, faqLd, jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";
import { PricingTiers, type TierVM } from "./PricingTiers";
import "../../landing.css";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/pricing",
    title: `Pricing — DPDP, SEBI CSCRF & ISO 27001 Compliance Plans | ${PRODUCT_NAME}`,
    description:
      "Starter ₹7,499/month, Professional ₹14,999/month or custom Enterprise — every plan includes the DPDP Act 2023 suite. Add SEBI CSCRF or ISO/IEC 27001:2022 with a 14-day trial.",
  });
}

/**
 * Used only if the Plan table cannot be read — mirrors the seeded plans in
 * prisma/seed-data/catalogs.ts (prices in paise).
 */
const FALLBACK_FEATURES: Record<string, PlanFeatures> = {
  starter: {
    assessments: "unlimited",
    frameworks: ["dpdp"],
    reports: ["pdf", "xlsx"],
  },
  professional: {
    assessments: "unlimited",
    frameworks: ["dpdp"],
    frameworkAddOns: true,
    ai: true,
    governance: true,
    reports: ["pdf", "xlsx", "docx"],
  },
  enterprise: {
    assessments: "unlimited",
    frameworks: ["dpdp"],
    frameworkAddOns: true,
    ai: true,
    governance: true,
    approvals: true,
    dpoCopilot: true,
    monitoring: true,
    sso: true,
    branding: true,
    managedEntities: 250,
    reports: ["pdf", "xlsx", "docx"],
  },
};

async function loadTiers(): Promise<TierVM[]> {
  const describe = (key: string) =>
    PLAN_PRODUCTS.find((p) => p.key === key)?.description ?? "";
  try {
    const plans = await prisma.plan.findMany({
      orderBy: { priceMonthly: "asc" },
      where: { key: { not: "free" } },
    });
    if (plans.length) {
      const rows = plans.map((p) => ({
        key: p.key,
        name: p.name,
        priceMonthly: p.priceMonthly,
        priceAnnual: p.priceAnnual,
        seatLimit: p.seatLimit,
        description: describe(p.key),
        features: (p.features as PlanFeatures) ?? {},
      }));
      // Sales-led (₹0) plans sort first by price — show them last.
      return [
        ...rows.filter((r) => r.priceMonthly > 0),
        ...rows.filter((r) => r.priceMonthly <= 0),
      ];
    }
  } catch {
    // fall through to the catalogue mirror
  }
  return PLAN_PRODUCTS.map((p) => ({
    key: p.key,
    name: p.name,
    priceMonthly: p.priceMonthly * 100,
    priceAnnual: p.priceAnnual * 100,
    seatLimit: p.seatLimit,
    description: p.description,
    features: FALLBACK_FEATURES[p.key] ?? {},
  }));
}

type Cell = boolean | string;

/** Comparison rows derived from each plan's real feature flags. */
function comparison(tiers: TierVM[]) {
  const row = (label: string, pick: (t: TierVM) => Cell) => ({
    label,
    cells: tiers.map(pick),
  });
  return [
    {
      group: "Frameworks",
      rows: [
        row(
          "DPDP Act 2023 suite",
          (t) => !!t.features.frameworks?.includes("dpdp"),
        ),
        row("SEBI CSCRF add-on", (t) => !!t.features.frameworkAddOns),
        row("ISO/IEC 27001:2022 add-on", (t) => !!t.features.frameworkAddOns),
      ],
    },
    {
      group: "Assessment & AI",
      rows: [
        row(
          "Unlimited assessments",
          (t) => t.features.assessments === "unlimited",
        ),
        row("English & हिन्दी", () => true),
        row("AI compliance consultant", (t) => !!t.features.ai),
        row("DPO copilot", (t) => !!t.features.dpoCopilot),
      ],
    },
    {
      group: "Registers & workflows",
      rows: [
        row(
          "Governance registers (RoPA, DPIA, consent, breach)",
          (t) => !!t.features.governance,
        ),
        row("Approval workflows", (t) => !!t.features.approvals),
        row("Continuous monitoring", (t) => !!t.features.monitoring),
      ],
    },
    {
      group: "Reporting",
      rows: [
        row(
          "PDF & Excel reports",
          (t) => !!t.features.reports?.includes("pdf"),
        ),
        row(
          "Word (DOCX) reports",
          (t) => !!t.features.reports?.includes("docx"),
        ),
      ],
    },
    {
      group: "Security & admin",
      rows: [
        row("AES-256 at rest · TLS 1.3 in transit", () => true),
        row("SSO & role-based access control", (t) => !!t.features.sso),
        row("Custom branding", (t) => !!t.features.branding),
        row("Multi-entity group oversight", (t) =>
          t.features.managedEntities
            ? `Up to ${t.features.managedEntities} entities`
            : false,
        ),
        row("Seats", (t) => `Up to ${t.seatLimit.toLocaleString("en-IN")}`),
      ],
    },
  ];
}

const FAQS = [
  {
    q: "How do framework trials work?",
    a: "SEBI CSCRF and ISO/IEC 27001:2022 each come with a 14-day trial on the Professional or Enterprise plan, so your team can run the assessment before committing. DPDP is included in every plan.",
  },
  {
    q: "Can I switch plans later?",
    a: "Yes. Upgrade at any time from the Billing page — your assessments, registers and evidence carry over.",
  },
  {
    q: "Which plans can add frameworks?",
    a: "Framework add-ons attach to the Professional and Enterprise plans and share the same workspace, evidence hub and audit pack. New frameworks join the library over time.",
  },
  {
    q: "Who issues the invoice?",
    a: `Invoices are issued by ${LEGAL_NAME}. For Enterprise agreements and procurement paperwork, talk to our team.`,
  },
] as const;

export default async function PricingPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [user, tiers] = await Promise.all([
    getCurrentUser().catch(() => null),
    loadTiers(),
  ]);
  const groups = comparison(tiers);

  const offers = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: PRODUCT_NAME,
    description:
      "Multi-framework governance, risk and compliance platform for DPDP Act 2023, SEBI CSCRF and ISO/IEC 27001:2022.",
    brand: { "@type": "Brand", name: "Dataspace Security" },
    offers: tiers
      .filter((t) => t.priceMonthly > 0)
      .map((t) => ({
        "@type": "Offer",
        name: `${t.name} plan`,
        price: Math.round(t.priceMonthly / 100),
        priceCurrency: "INR",
        url: `${SITE_URL}/${locale}/pricing`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: Math.round(t.priceMonthly / 100),
          priceCurrency: "INR",
          unitCode: "MON",
        },
      })),
  };

  return (
    <div className="lp sp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(offers)}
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
            { name: "Pricing", path: "/pricing" },
          ]),
        )}
      />
      <HomeMotion />

      <PageHero
        eyebrow="Pricing"
        title={
          <>
            Platform access, <em>priced per team</em>
          </>
        }
        lede="Every plan includes the DPDP suite. Add frameworks as you grow."
      />

      <section className="sp-pricing" aria-label="Plans">
        <div className="wrap">
          <PricingTiers tiers={tiers} isLoggedIn={Boolean(user)} />
        </div>
      </section>

      <section className="sp-includes" aria-label="Every plan includes">
        <div className="wrap sp-includes__in">
          <p className="eyebrow">Every plan includes</p>
          <ul>
            {[
              { Icon: Languages, label: "English & हिन्दी" },
              { Icon: Lock, label: "AES-256 encryption" },
              { Icon: Globe2, label: "Region pinning" },
              { Icon: FileDown, label: "Audit-ready exports" },
              { Icon: CalendarClock, label: "Statutory calendars" },
            ].map(({ Icon, label }) => (
              <li key={label}>
                <Icon size={16} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band-pad">
        <div className="wrap">
          <SectionHead
            eyebrow="Framework add-ons"
            title={
              <>
                Add frameworks as your <em>obligations grow</em>
              </>
            }
            lede="Each suite ships with its own assessment, registers, calendar and reporting, on one shared evidence base. Add-ons attach to the Professional and Enterprise plans."
          />
          <ul className="sp-addons">
            {LIVE_FRAMEWORKS.map((f, i) => {
              const p = FRAMEWORK_PRODUCTS.find((x) => x.key === f.key);
              if (!p) return null;
              return (
                <li key={f.key} className={`rv d${i}`}>
                  <Link href={`/frameworks/${f.slug}`}>
                    <span
                      className="sp-fw__code"
                      style={{
                        background: `var(--${f.tone}s)`,
                        color:
                          f.tone === "dp" ? "var(--bri)" : `var(--${f.tone}i)`,
                      }}
                    >
                      {f.code}
                    </span>
                    <span className="sp-addons__name">
                      <b>{p.name}</b>
                      <small>
                        {f.category}
                        {p.planGranted ? "" : ` · ${p.trialDays}-day trial`}
                      </small>
                    </span>
                    <span className="sp-addons__meta">
                      {p.controls} controls
                    </span>
                    <span className="sp-addons__meta">
                      {f.readiness} readiness
                    </span>
                    <span className="sp-badge sp-badge--live">
                      <i aria-hidden="true" />
                      Live
                    </span>
                    <b className="sp-addons__price">
                      {p.planGranted
                        ? "Included in every plan"
                        : `₹${p.priceInr.toLocaleString("en-IN")} / yr`}
                    </b>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="sp-soonlabel">Coming soon</p>
          <ul className="sp-soongrid">
            {ROADMAP_FRAMEWORKS.map((r) => (
              <li key={r.code}>
                <b>{r.name}</b>
                <small>{r.category}</small>
                <span>Pricing TBA</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band-pad soft">
        <div className="wrap">
          <SectionHead
            center
            eyebrow="Compare plans"
            title={
              <>
                Everything, <em>side by side</em>
              </>
            }
          />
          <div className="sp-compare rv">
            <table>
              <caption className="sr-only">Plan feature comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  {tiers.map((t) => (
                    <th
                      scope="col"
                      key={t.key}
                      className={t.key === "professional" ? "is-hl" : undefined}
                    >
                      <b>{t.name}</b>
                      <small>
                        {t.priceMonthly > 0
                          ? `₹${Math.round(t.priceMonthly / 100).toLocaleString("en-IN")}/mo`
                          : "Custom"}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.group}>
                  <tr className="sp-compare__group">
                    <th scope="colgroup" colSpan={tiers.length + 1}>
                      {g.group}
                    </th>
                  </tr>
                  {g.rows.map((r) => (
                    <tr key={r.label}>
                      <th scope="row">{r.label}</th>
                      {r.cells.map((c, i) => (
                        <td
                          key={tiers[i].key}
                          className={
                            tiers[i].key === "professional"
                              ? "is-hl"
                              : undefined
                          }
                        >
                          {c === true ? (
                            <Check
                              size={17}
                              className="sp-yes"
                              aria-label="Included"
                            />
                          ) : c === false ? (
                            <Minus
                              size={16}
                              className="sp-no"
                              aria-label="Not included"
                            />
                          ) : (
                            c
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <FaqSection
        eyebrow="Pricing FAQ"
        title="Questions about billing"
        faqs={FAQS}
        name="pricing-faq"
        soft={false}
      />

      <CtaBand
        eyebrow="Not sure which plan fits?"
        title="Get a plan and framework mix in one call"
        body="Tell us your sector and obligations — we'll recommend the right plan and add-ons."
        primary={{ label: "Start Assessment", href: "/signup" }}
        secondary={{ label: "Talk to sales", href: "/contact?type=sales" }}
      />
    </div>
  );
}
