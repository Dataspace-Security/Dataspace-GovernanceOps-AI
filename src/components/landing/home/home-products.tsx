import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { PLAN_PRODUCTS, formatPlanPrice } from "@/lib/plan-catalog";
import { COMING_SOON } from "./home-content";
import { HomeSuites, type Suite } from "./home-suites";

/**
 * Marketing copy for each framework SKU, keyed to `FRAMEWORK_PRODUCTS`.
 * Names, prices and control counts come from the catalogue itself so the
 * page can never drift from what is actually sold.
 */
const SUITE_COPY: Record<
  string,
  Pick<Suite, "sub" | "tone" | "title" | "blurb" | "features"> & {
    href: string;
  }
> = {
  dpdp: {
    sub: "Data protection",
    tone: "dp",
    title: "DPDP Act 2023 Compliance Suite",
    blurb:
      "India's Digital Personal Data Protection Act, end to end — from a structured assessment to the operational registers a Data Fiduciary must run every day.",
    features: [
      "Structured assessment with readiness scoring and an AI-refined action plan",
      "RoPA, DPIA, consent ledger, processor DPAs and breach-incident registers",
      "Data-principal request (DPR) portal with statutory SLA clocks",
      "Continuous monitoring, evidence hub and one-click audit pack",
    ],
    href: "/frameworks/dpdp",
  },
  sebi_cscrf: {
    sub: "Cyber resilience",
    tone: "se",
    title: "SEBI CSCRF Compliance Suite",
    blurb:
      "SEBI's Cyber Security & Cyber Resilience Framework for regulated entities — graded to your RE category, with the Annexure-K Cyber Capability Index computed from real measured values.",
    features: [
      "RE-category scoping per the official exemption matrix (MII to self-certification)",
      "CCI workbook with all 23 weighted parameters and maturity bands",
      "VAPT, cyber-audit, exception and SBOM registers with statutory timelines",
      "Compliance calendar with escalations, board reports and MD/CEO declarations",
    ],
    href: "/frameworks/sebi-cscrf",
  },
  iso_27001: {
    sub: "ISMS certification",
    tone: "is",
    title: "ISO/IEC 27001:2022 Compliance Suite",
    blurb:
      "The international ISMS standard — management-system clauses 4–10 and all 93 Annex A controls, with a Statement of Applicability, risk treatment and the full certification lifecycle.",
    features: [
      "Statement of Applicability with justification for every Annex A control",
      "Risk register, risk treatment plan and CAPA workflow",
      "Internal audit, management review and competence records",
      "Stage 1 → Stage 2 → surveillance certification tracking",
    ],
    href: "/frameworks/iso-27001",
  },
};

/** Catalogue + copy → the props the tabbed showcase renders. */
const SUITES: Suite[] = FRAMEWORK_PRODUCTS.flatMap((product, index) => {
  const copy = SUITE_COPY[product.key];
  if (!copy) return [];
  return [
    {
      key: product.key,
      no: String(index + 1).padStart(2, "0"),
      name: product.name,
      sub: copy.sub,
      tone: copy.tone,
      // Control counts live in the "Answer once" breakdown; here: the offer.
      eyebrow: product.planGranted
        ? "Included in every plan"
        : `₹${product.priceInr.toLocaleString("en-IN")}/yr add-on · ${product.trialDays}-day trial`,
      title: copy.title,
      blurb: copy.blurb,
      features: copy.features,
      cta: product.planGranted
        ? {
            label: `Explore ${product.name.replace(" Act 2023", "")} suite`,
            href: copy.href,
          }
        : { label: `Start ${product.trialDays}-day trial`, href: "/signup" },
      more: product.planGranted ? null : copy.href,
    },
  ];
});

function Tick({ children }: { children: React.ReactNode }) {
  return (
    <li>
      <Check size={15} strokeWidth={2.6} aria-hidden="true" />
      {children}
    </li>
  );
}

/**
 * The public product catalogue: every purchasable SKU with its price.
 *
 * Framework suites come from `FRAMEWORK_PRODUCTS` and subscription plans from
 * `PLAN_PRODUCTS`, so this section always reflects what the checkout actually
 * sells.
 */
export function HomeProducts() {
  return (
    <section className="band-pad soft" id="products">
      <div className="wrap">
        <div className="head-row">
          <div>
            <p className="eyebrow rv">Live framework suites</p>
            <h2 className="title rv d1">
              Every framework ships as <em>a complete suite</em>
            </h2>
          </div>
          <p className="lede rv d2" style={{ maxWidth: "46ch", margin: 0 }}>
            Its own assessment, registers, calendar and reporting — on one
            workspace, one evidence base and one answer set. New frameworks plug
            into the same core.
          </p>
        </div>

        <HomeSuites suites={SUITES} />

        <div className="hv-library rv">
          <b style={{ fontSize: 14, marginRight: 6 }}>
            Coming next to the library
          </b>
          {COMING_SOON.map((name) => (
            <span key={name} className="hv-soonchip">
              {name}
            </span>
          ))}
          <Link
            className="link-arrow"
            href="/frameworks#request"
            style={{ marginLeft: "auto" }}
          >
            Request a framework
            <ArrowRight
              className="arrow"
              size={13}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Subscription plans — every purchasable plan from `PLAN_PRODUCTS`, plus the
 * benefits each plan shares.
 */
export function HomePlans() {
  return (
    <section className="band-pad" id="pricing">
      <div className="wrap">
        <div className="head-row">
          <div>
            <p className="eyebrow rv">Subscription plans</p>
            <h2 className="title rv d1">
              Platform Access, <em>Priced per Team</em>
            </h2>
          </div>
          <p className="lede rv d2" style={{ maxWidth: "38ch", margin: 0 }}>
            Every plan includes the DPDP suite. Add SEBI CSCRF or ISO 27001 to
            the Professional or Enterprise plan as a framework add-on.
          </p>
        </div>

        <div className="plans">
          {PLAN_PRODUCTS.map((plan, index) => (
            <article
              className={[
                "plan",
                "rv",
                index ? `d${index}` : "",
                plan.key === "professional" ? "plan--featured" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              key={plan.key}
            >
              <p className="plan__no">
                Plan {String(index + 1).padStart(2, "0")}
              </p>
              <h3>{plan.name}</h3>

              <p className="plan__price">
                <b>{formatPlanPrice(plan.priceMonthly)}</b>
                <span>{plan.priceMonthly > 0 ? "per month" : "pricing"}</span>
              </p>
              <p className="plan__annual">
                {plan.priceAnnual > 0
                  ? `or ₹${plan.priceAnnual.toLocaleString("en-IN")} per year — two months free`
                  : "Annual agreement · talk to sales"}
              </p>

              <p>{plan.description}</p>

              <ul className="ticks">
                {plan.highlights.map((highlight) => (
                  <Tick key={highlight}>{highlight}</Tick>
                ))}
              </ul>

              <Link
                className={`btn btn--sm ${
                  plan.key === "professional" ? "btn--primary" : "btn--outline"
                }`}
                href={plan.priceMonthly > 0 ? "/pricing" : "/contact"}
              >
                {plan.priceMonthly > 0 ? "Choose Plan" : "Talk to Sales"}
                <ArrowRight
                  className="arrow"
                  size={14}
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
