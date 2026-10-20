import { ArrowRight, Quote } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LEGAL_NAME } from "@/lib/company";

const VOICES = [
  {
    quote:
      "DPDP and SEBI in one place — structured controls and evidence saved us weeks of duplicate work.",
    initials: "HC",
    name: "Head of Compliance",
    org: "Fintech, Bengaluru",
  },
  {
    quote:
      "The AI consultant turned our gaps into a prioritised remediation plan our board could actually follow.",
    initials: "CR",
    name: "Chief Risk Officer",
    org: "Manufacturing, Pune",
  },
  {
    quote:
      "Audit-ready reports in a click — executive, detailed and management views straight out of the platform.",
    initials: "DP",
    name: "Data Protection Officer",
    org: "Healthcare, Delhi",
  },
] as const;

export const FAQS = [
  {
    q: "Which regulations does GovernanceOps support?",
    a: "Three are live today: DPDP Act 2023, SEBI CSCRF and ISO/IEC 27001:2022. DPDP is included in every plan; SEBI CSCRF and ISO 27001 are annual add-ons with a 14-day trial. RBI, IRDAI, CERT-In and more are on the roadmap.",
  },
  {
    q: "How does the AI consultant work?",
    a: "Guided interviews, remediation roadmaps and a grounded DPO copilot — it turns your assessment answers into a prioritised action plan across every framework.",
  },
  {
    q: "Can I export reports for auditors?",
    a: "Yes — executive, detailed and management reports in PDF and Excel on demand, plus board and auditor packs as PDF, Excel or ZIP with statutory-grade timestamps.",
  },
  {
    q: "Is my data secure?",
    a: "Yes. You choose where it is stored, you control who sees it with role-based access, and you can export or delete it at any time. The full list of security controls is in the Trust & Security section above.",
  },
  {
    q: "Who operates this service?",
    a: `This platform is owned and operated by ${LEGAL_NAME}. Full company details, including our registered office address, are published on the Legal & Company Information page.`,
  },
] as const;

export function HomeVoices() {
  return (
    <section className="band-pad soft">
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">Customer stories</p>
          <h2 className="title rv d1">
            Trusted by <em>Compliance-Minded Teams</em>
          </h2>
        </div>

        <div className="voices">
          {VOICES.map(({ quote, initials, name, org }, index) => (
            <figure
              className={`voice rv${index ? ` d${index}` : ""}`}
              key={name}
            >
              <Quote className="quote" size={26} aria-hidden="true" />
              <blockquote>{quote}</blockquote>
              <figcaption className="who">
                <span className="av">{initials}</span>
                <span>
                  <b>{name}</b>
                  <span>{org}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePricingTeaser() {
  return (
    <section className="band-pad" id="pricing">
      <div className="wrap">
        <div className="pricing rv">
          <p className="eyebrow" style={{ justifyContent: "center" }}>
            Simple pricing
          </p>
          <h2>Plans That Scale with You</h2>
          <p>Start free, upgrade when you need full compliance power.</p>
          <Link className="btn btn--primary" href="/pricing">
            View All Plans
            <ArrowRight
              className="arrow"
              size={16}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function HomeFaq() {
  return (
    <section className="band-pad soft" id="faq">
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">FAQ</p>
          <h2 className="title rv d1" style={{ maxWidth: "24ch" }}>
            Frequently Asked Questions
          </h2>
        </div>

        {/* A shared `name` makes these an exclusive accordion: opening one
            closes the rest. Native browser behaviour — no client JS. Browsers
            without support simply allow several open at once. */}
        <div className="faq">
          {FAQS.map(({ q, a }, index) => (
            <details
              className={`qa rv${index ? ` d${Math.min(index, 3)}` : ""}`}
              key={q}
              name="home-faq"
              open={index === 0}
            >
              <summary>{q}</summary>
              <div className="qa__a">{a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeCta() {
  return (
    <section className="band-pad" id="cta">
      <div className="wrap">
        <div className="cta rv">
          <p
            className="eyebrow"
            style={{ color: "#cec9f6", justifyContent: "center" }}
          >
            Get Started
          </p>
          <h2>Make Your Organisation Audit-Ready</h2>
          <p>
            Assess, remediate and report across every framework from a single
            platform.
          </p>
          <div className="cta__btns">
            <Link className="btn btn--onband" href="/signup">
              Get Started
              <ArrowRight
                className="arrow"
                size={16}
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
            <Link className="btn btn--onband-ghost" href="/contact">
              Book Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
