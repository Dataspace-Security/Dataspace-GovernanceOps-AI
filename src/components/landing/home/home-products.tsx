import {
  ArrowRight,
  Calendar,
  Check,
  FileCheck,
  LayoutGrid,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { FRAMEWORK_PRODUCTS, formatPriceInr } from "@/lib/framework-catalog";
import { PLAN_PRODUCTS, formatPlanPrice } from "@/lib/plan-catalog";

/**
 * Marketing copy for each framework SKU, keyed to `FRAMEWORK_PRODUCTS`.
 * Names, prices and control counts come from the catalogue itself so the
 * page can never drift from what is actually sold.
 */
const SUITE_COPY: Record<
  string,
  {
    title: string;
    blurb: string;
    features: readonly string[];
    mockup: React.ReactNode;
    mockupLabel: string;
    href: string;
    url: string;
  }
> = {
  dpdp: {
    title: "DPDP Act 2023 Compliance Suite",
    blurb:
      "India's Digital Personal Data Protection Act, end to end — from a structured assessment to the operational registers a Data Fiduciary must run every day.",
    features: [
      "Structured assessment with readiness scoring and an AI-refined action plan",
      "RoPA, DPIA, consent ledger, processor DPAs and breach-incident registers",
      "Data-principal request (DPR) portal with statutory SLA clocks",
      "Continuous monitoring, evidence hub and one-click audit pack",
    ],
    mockupLabel:
      "Product screenshot: the DPDP suite showing the assessment at 86 percent, with the RoPA, DPIA, consent and breach registers and their record counts.",
    href: "/compliance",
    url: "app.governanceops.ai/governance",
    mockup: (
      <>
        <div className="apptop">
          <b>DPDP Readiness</b>
          <span className="apptop__r">
            <span className="avat" aria-hidden="true">
              PS
            </span>
          </span>
        </div>
        <div className="fwrows">
          <div className="fwrow">
            <span>
              <i style={{ background: "#534ab7" }} />
              Assessment · 250 questions
            </span>
            <em>86%</em>
            <span className="bar">
              <i
                data-fill={86}
                style={
                  {
                    background: "#534ab7",
                    "--fill": "86%",
                  } as React.CSSProperties
                }
              />
            </span>
          </div>
        </div>
        <div className="regs">
          <span className="reg">
            <i />
            RoPA <em>148</em>
          </span>
          <span className="reg">
            <i />
            DPIA <em>26</em>
          </span>
          <span className="reg">
            <i />
            Consent Ledger <em>4.2k</em>
          </span>
          <span className="reg">
            <i />
            Breach Register <em>3</em>
          </span>
        </div>
      </>
    ),
  },
  sebi_cscrf: {
    title: "SEBI CSCRF Compliance Suite",
    blurb:
      "SEBI's Cyber Security & Cyber Resilience Framework for regulated entities — graded to your RE category, with the Annexure-K Cyber Capability Index computed from real measured values.",
    features: [
      "RE-category scoping per the official exemption matrix (MII to self-certification)",
      "CCI workbook with all 23 weighted parameters and maturity bands",
      "VAPT, cyber-audit, exception and SBOM registers with statutory timelines",
      "Compliance calendar with escalations, board reports and MD/CEO declarations",
    ],
    mockupLabel:
      "Product screenshot: the SEBI CSCRF suite showing a Cyber Capability Index of 61.4 in the Maturing band, with governance, identify and protect parameter scores.",
    href: "/sebi",
    url: "app.governanceops.ai/sebi",
    mockup: (
      <>
        <div className="apptop">
          <b>Cyber Capability Index</b>
          <span className="apptop__r">
            <span className="avat" aria-hidden="true">
              PS
            </span>
          </span>
        </div>
        <p className="cci">
          <b>61.4</b>
          <span>/ 100 · Annexure-K</span>
          <span className="tag-band">Maturing</span>
        </p>
        <div className="fwrows">
          {[
            { name: "Governance", score: 72, color: "#534ab7" },
            { name: "Identify", score: 64, color: "#3c3489" },
            { name: "Protect", score: 55, color: "#9a6700" },
          ].map(({ name, score, color }) => (
            <div className="fwrow" key={name}>
              <span>
                <i style={{ background: color }} />
                {name}
              </span>
              <em>{score}</em>
              <span className="bar">
                <i
                  data-fill={score}
                  style={
                    {
                      background: color,
                      "--fill": `${score}%`,
                    } as React.CSSProperties
                  }
                />
              </span>
            </div>
          ))}
        </div>
      </>
    ),
  },
  iso_27001: {
    title: "ISO/IEC 27001:2022 Compliance Suite",
    blurb:
      "The international ISMS standard — management-system clauses 4–10 and all 93 Annex A controls, with a Statement of Applicability, risk treatment and the full certification lifecycle.",
    features: [
      "Statement of Applicability with justification for every Annex A control",
      "Risk register, risk treatment plan and CAPA workflow",
      "Internal audit, management review and competence records",
      "Stage 1 → Stage 2 → surveillance certification tracking",
    ],
    mockupLabel:
      "Product screenshot: the ISO 27001 suite showing the Statement of Applicability at 81 percent with clause, Annex A and certification-stage progress.",
    href: "/iso",
    url: "app.governanceops.ai/iso",
    mockup: (
      <>
        <div className="apptop">
          <b>ISMS Readiness</b>
          <span className="apptop__r">
            <span className="avat" aria-hidden="true">
              PS
            </span>
          </span>
        </div>
        <div className="fwrows">
          {[
            { name: "Annex A Controls · 93", score: 81, color: "#0f8a5f" },
            { name: "Clauses 4–10", score: 88, color: "#534ab7" },
          ].map(({ name, score, color }) => (
            <div className="fwrow" key={name}>
              <span>
                <i style={{ background: color }} />
                {name}
              </span>
              <em>{score}%</em>
              <span className="bar">
                <i
                  data-fill={score}
                  style={
                    {
                      background: color,
                      "--fill": `${score}%`,
                    } as React.CSSProperties
                  }
                />
              </span>
            </div>
          ))}
        </div>
        <div className="regs">
          <span className="reg">
            <i />
            SoA <em>93</em>
          </span>
          <span className="reg">
            <i />
            Risks <em>62</em>
          </span>
          <span className="reg">
            <i />
            CAPA <em>11</em>
          </span>
          <span className="reg">
            <i />
            Audits <em>4</em>
          </span>
        </div>
      </>
    ),
  },
};

const SHARED_BENEFITS = [
  {
    Icon: LayoutGrid,
    title: "One Workspace",
    body: "Every product shares evidence, approvals, notifications and the audit pack.",
  },
  {
    Icon: Calendar,
    title: "Statutory Calendars",
    body: "Filing cadences and deadlines derived from the regulations — with escalation.",
  },
  {
    Icon: FileCheck,
    title: "Audit-Ready Output",
    body: "Executive, board and auditor packs in PDF, Excel and ZIP — in one click.",
  },
] as const;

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
            <p className="eyebrow rv">Our products</p>
            <h2 className="title rv d1">
              Pick Your Framework. Get a <em>Complete Compliance Suite.</em>
            </h2>
          </div>
          <p className="lede rv d2" style={{ maxWidth: "38ch", margin: 0 }}>
            Each framework ships as a standalone product — its own assessment,
            registers, calendar and audit-ready reporting — on one unified
            workspace.
          </p>
        </div>

        <div className="products products--trio">
          {FRAMEWORK_PRODUCTS.map((product, index) => {
            const copy = SUITE_COPY[product.key];
            if (!copy) return null;
            return (
              <article
                className={`product rv${index ? ` d${index}` : ""}`}
                key={product.key}
              >
                <figure className="pshot" style={{ margin: 0 }}>
                  <div
                    className="appshot appshot--mini"
                    role="img"
                    aria-label={copy.mockupLabel}
                  >
                    <div className="appshot__bar">
                      <span className="dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="appshot__url">{copy.url}</span>
                    </div>
                    <div className="appshot__body">
                      <div className="appmain">{copy.mockup}</div>
                    </div>
                  </div>
                </figure>

                <div className="product__body">
                  <p className="product__no">
                    Framework {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3>{copy.title}</h3>
                  <p>{copy.blurb}</p>

                  <p className="product__price">
                    {product.planGranted ? (
                      <span className="product__incl">
                        Included with every paid plan
                      </span>
                    ) : (
                      <>
                        <b>₹{product.priceInr.toLocaleString("en-IN")}</b>
                        <span>
                          per year · {product.controls} controls ·{" "}
                          {product.trialDays}-day trial
                        </span>
                      </>
                    )}
                  </p>

                  <ul className="ticks">
                    {copy.features.map((feature) => (
                      <Tick key={feature}>{feature}</Tick>
                    ))}
                  </ul>

                  <div className="product__cta">
                    <Link
                      className={`btn btn--sm ${index === 0 ? "btn--primary" : "btn--outline"}`}
                      href="/signup"
                    >
                      Get Started
                      <ArrowRight
                        className="arrow"
                        size={14}
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    </Link>
                    <Link className="link-arrow" href="/frameworks">
                      {formatPriceInr(product.priceInr)}
                      <ArrowRight
                        className="arrow"
                        size={13}
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* ---- Subscription plans ---- */}
        <div className="head-row" style={{ marginTop: "clamp(44px,5vw,64px)" }}>
          <div>
            <p className="eyebrow rv">Subscription plans</p>
            <h2 className="title rv d1">
              Platform Access, <em>Priced per Team</em>
            </h2>
          </div>
          <p className="lede rv d2" style={{ maxWidth: "38ch", margin: 0 }}>
            Every plan includes the DPDP suite. Add SEBI CSCRF or ISO 27001 to
            any paid plan as a framework add-on.
          </p>
        </div>

        <div className="plans">
          {PLAN_PRODUCTS.map((plan, index) => (
            <article
              className={`plan rv${index ? ` d${index}` : ""}${
                plan.key === "professional" ? "plan--featured" : ""
              }`}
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

        <div className="shared">
          {SHARED_BENEFITS.map(({ Icon, title, body }, index) => (
            <div className={`rv${index ? ` d${index}` : ""}`} key={title}>
              <h4>
                <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
                {title}
              </h4>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
