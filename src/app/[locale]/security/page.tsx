import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import {
  ArrowRight,
  Bug,
  Check,
  FileText,
  Fingerprint,
  Globe2,
  KeyRound,
  Lock,
  ScrollText,
  ServerCog,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { HomeMotion } from "@/components/landing/home";
import {
  CtaBand,
  FaqSection,
  SectionHead,
} from "@/components/landing/site/site-ui";
import { PRODUCT_NAME, SECURITY_EMAIL } from "@/lib/company";
import { breadcrumbLd, faqLd, jsonLd, pageMetadata } from "@/lib/seo";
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
    path: "/security",
    title: `Trust & Security — Encryption, Data Residency, AI Governance | ${PRODUCT_NAME}`,
    description:
      "How Dataspace GovernanceOps AI protects compliance data: AES-256 at rest, TLS 1.3 in transit, India (Mumbai) or global data residency, SSO and RBAC, no AI training on customer data, and penetration testing by Dataspace Security.",
  });
}

const POSTURE = [
  { k: "Encryption at rest", v: "AES-256" },
  { k: "Encryption in transit", v: "TLS 1.3" },
  { k: "Data region", v: "India (Mumbai)" },
  { k: "AI training on customer data", v: "Never" },
  { k: "Single sign-on", v: "SAML · OIDC" },
  { k: "Audit trail", v: "Every change" },
  { k: "Company certified", v: "ISO 27001 · ISO 9001" },
] as const;

const PILLARS = [
  {
    Icon: Lock,
    title: "Data protection",
    body: "Your compliance records are encrypted end to end, at rest and in transit.",
    points: [
      "AES-256 encryption at rest",
      "TLS 1.3 for every connection",
      "Encrypted evidence storage",
    ],
  },
  {
    Icon: KeyRound,
    title: "Identity & access",
    body: "Only the right people see the right registers, and access follows your directory.",
    points: [
      "SSO via SAML / OIDC — Okta, Azure AD, Google Workspace",
      "Role-based access control",
      "MFA required across our own systems, access reviewed quarterly",
      "Read-only auditor access, scoped to the engagement",
    ],
  },
  {
    Icon: Globe2,
    title: "Data residency",
    body: "Keep data where your regulators expect it — chosen per workspace.",
    points: [
      "India (Mumbai) or global region",
      "Evidence pinned to the same region",
    ],
  },
  {
    Icon: Sparkles,
    title: "AI governance",
    body: "The AI consultant assists your team — it never replaces their judgement.",
    points: [
      "Customer data never used to train AI models",
      "Grounded on your workspace, with sources",
      "Human approval before plans are adopted",
    ],
  },
  {
    Icon: Bug,
    title: "Application security",
    body: "Built and tested by a team that breaks systems for a living.",
    points: [
      "Penetration-tested by the Dataspace Security VAPT team",
      "Annual third-party penetration test of our own estate",
      "Findings tracked to closure",
      "Secure development with code review",
    ],
  },
  {
    Icon: ScrollText,
    title: "Auditability",
    body: "Every action leaves a trail your auditors can follow.",
    points: [
      "Audit trail of every answer, approval and evidence change",
      "Statutory-grade timestamps on exports",
      "Board, auditor and regulator packs",
    ],
  },
] as const;

const FLOW = [
  {
    Icon: Users,
    step: "01 · Users",
    name: "Your team",
    meta: "Browser · TLS 1.3",
  },
  {
    Icon: Fingerprint,
    step: "02 · Identity",
    name: "SSO gateway",
    meta: "SAML / OIDC · RBAC",
  },
  {
    Icon: ServerCog,
    step: "03 · Application",
    name: "GovernanceOps AI",
    meta: "India (Mumbai) region",
  },
  {
    Icon: Lock,
    step: "04 · Data",
    name: "Encrypted stores",
    meta: "Database & evidence · AES-256",
  },
] as const;

const DOCS = [
  { name: "Data Processing Agreement (DPA)", kind: "PDF" },
  { name: "Sub-processor list", kind: "PDF" },
  { name: "VAPT summary report", kind: "PDF · under NDA" },
  { name: "ISO/IEC 27001:2022 & ISO 9001 certificates", kind: "On request" },
] as const;

const FAQS = [
  {
    q: "Where is my data stored?",
    a: "You choose the region — India (Mumbai) or global. Your workspace data and evidence stay in that region.",
  },
  {
    q: "Is my data used to train AI models?",
    a: "Never. The AI consultant is grounded on your workspace to answer your questions, but customer data is not used to train AI models.",
  },
  {
    q: "How is the platform itself tested?",
    a: "Dataspace Security's own VAPT team penetration-tests the platform, and findings are tracked to closure. A summary report is available under NDA.",
  },
  {
    q: "Do you support SSO?",
    a: "Yes — SAML and OIDC single sign-on with Okta, Azure AD or Google Workspace, with role-based access control, on the Enterprise plan.",
  },
  {
    q: "Is Dataspace Security certified?",
    a: "Yes. Dataspace Security Private Limited is independently audited and certified to ISO/IEC 27001:2022 (information security) and ISO 9001 (quality). Certificates are available to prospects on request.",
  },
  {
    q: "Can auditors verify our records?",
    a: "Every change is written to an audit trail, and exports carry statutory-grade timestamps so auditors can trace who did what, and when.",
  },
] as const;

export default async function SecurityPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="lp sp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(faqLd(FAQS))}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd(locale, [
            { name: "Home", path: "/" },
            { name: "Trust & Security", path: "/security" },
          ]),
        )}
      />
      <HomeMotion />

      {/* HERO — navy band */}
      <section className="sp-sec-hero">
        <div className="wrap sp-sec-hero__in">
          <div>
            <p className="eyebrow an">Trust &amp; security</p>
            <h1 className="sp-hero__h an">
              Built by a security firm,{" "}
              <em>held to the bar we audit others against</em>
            </h1>
            <p className="lede an">
              {PRODUCT_NAME} is engineered by Dataspace Security — the same
              practitioners who run VAPT, ISMS and DPDP engagements for
              regulated Indian enterprises. Every safeguard below is one we
              would ask of you.
            </p>
            <div className="sp-fhero__cta an">
              <a className="btn btn--onband" href="#documents">
                Request security documents
                <ArrowRight className="arrow" size={16} aria-hidden="true" />
              </a>
              <a className="btn btn--onband-ghost" href="#disclosure">
                Report a vulnerability
              </a>
            </div>
          </div>
          <div className="sp-posture an" aria-label="Security posture">
            <p className="sp-posture__hd">
              <ShieldCheck size={16} aria-hidden="true" />
              Security posture
              <span>
                <i aria-hidden="true" />
                Live
              </span>
            </p>
            <dl>
              {POSTURE.map((p) => (
                <div key={p.k}>
                  <dt>{p.k}</dt>
                  <dd>
                    {p.v}
                    <Check size={14} aria-hidden="true" />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="sp-posture__ft">Platform defaults.</p>
          </div>
        </div>
      </section>

      {/* PILLARS */}
      <section className="band-pad">
        <div className="wrap">
          <SectionHead
            eyebrow="Security pillars"
            title={
              <>
                Six layers between <em>your data and risk</em>
              </>
            }
            lede="Compliance data is some of the most sensitive an organisation holds — gap lists, incidents, personal-data inventories. We treat it that way."
          />
          <ul className="sp-modgrid sp-pillars">
            {PILLARS.map(({ Icon, title, body, points }, i) => (
              <li key={title} className={`rv d${i % 3}`}>
                <span className="sp-pillars__ico">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="sp-modgrid__no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
                <ul className="sp-ticks">
                  {points.map((pt) => (
                    <li key={pt} className="sp-tick">
                      <Check size={15} color="var(--ok)" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* DATA FLOW */}
      <section className="band-pad soft">
        <div className="wrap">
          <SectionHead
            center
            eyebrow="Architecture"
            title={
              <>
                How your <em>data moves</em>
              </>
            }
            lede="Every request is authenticated at the edge, served from your chosen region and written to encrypted stores. The AI consultant works in an isolated boundary and never trains on your data."
          />
          <ol className="sp-flow">
            {FLOW.map(({ Icon, step, name, meta }, i) => (
              <li key={step} className={`rv d${i}`}>
                <span className="sp-flow__ico">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <small>{step}</small>
                <b>{name}</b>
                <span>{meta}</span>
              </li>
            ))}
          </ol>
          <div className="sp-flow__ai rv d3">
            <Sparkles size={16} aria-hidden="true" />
            <div>
              <b>AI consultant — isolated boundary</b>
              <span>
                Grounded on your workspace · no model training on customer data
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* DISCLOSURE + DOCUMENTS */}
      <section className="band-pad">
        <div className="wrap sp-why">
          <div className="sp-card rv" id="disclosure">
            <span className="sp-pillars__ico">
              <Bug size={18} aria-hidden="true" />
            </span>
            <h2>Responsible disclosure</h2>
            <p>
              Found a vulnerability? We&apos;re a security firm — we want to
              hear about it. Report it privately and our team will acknowledge,
              triage and keep you updated through remediation.
            </p>
            <ul className="sp-ticks">
              <li className="sp-tick">
                <Check size={15} color="var(--ok)" aria-hidden="true" />
                <span>
                  Acknowledged within 2 business days, with updates through
                  triage
                </span>
              </li>
              <li className="sp-tick">
                <Check size={15} color="var(--ok)" aria-hidden="true" />
                <span>
                  No legal threats for good-faith, in-scope research — and
                  credit if you want it
                </span>
              </li>
              <li className="sp-tick">
                <Check size={15} color="var(--ok)" aria-hidden="true" />
                <span>
                  Please don&apos;t access other customers&apos; data or disrupt
                  service
                </span>
              </li>
            </ul>
            <a
              className="btn btn--outline"
              href={`mailto:${SECURITY_EMAIL}?subject=Security%20report`}
            >
              Report to {SECURITY_EMAIL}
            </a>
          </div>
          <div className="sp-card rv d1" id="documents">
            <span className="sp-pillars__ico">
              <FileText size={18} aria-hidden="true" />
            </span>
            <h2>Request security documents</h2>
            <p>
              Running vendor due diligence? We share our security pack under NDA
              with prospective and current customers.
            </p>
            <ul className="sp-docs">
              {DOCS.map((d) => (
                <li key={d.name}>
                  <span>{d.name}</span>
                  <small>{d.kind}</small>
                </li>
              ))}
            </ul>
            <Link
              className="btn btn--primary"
              href="/contact?type=sales&topic=security-pack"
            >
              Request the security pack
              <ArrowRight className="arrow" size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <FaqSection title="Security FAQ" faqs={FAQS} name="security-faq" />

      <CtaBand
        eyebrow="See it for yourself"
        title="Walk through our security with a specialist"
        body="A 30-minute session covering architecture, residency, access controls and the security pack."
        primary={{ label: "Book Demo", href: "/contact" }}
        secondary={{ label: "View pricing", href: "/pricing" }}
      />
    </div>
  );
}
