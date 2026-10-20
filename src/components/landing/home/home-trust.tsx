import {
  Check,
  Download,
  Globe,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ShotFrame } from "./shot-frame";

const TRUST_CELLS = [
  {
    Icon: Check,
    title: "Full Audit Trail",
    body: "Every answer, approval and evidence change is logged — who, what and when.",
  },
  {
    Icon: Lock,
    title: "Encrypted End to End",
    body: "AES-256 at rest and TLS 1.3 in transit. No exceptions.",
  },
  {
    Icon: ShieldCheck,
    title: "Zero AI Training",
    body: "Your data is never used to train AI models. Ever.",
  },
  {
    Icon: Globe,
    title: "Region-Pinned",
    body: "Choose India (Mumbai) or global. Data stays where regulators expect.",
  },
  {
    Icon: Download,
    title: "VAPT-Tested",
    body: "The platform itself is penetration-tested by the Dataspace Security VAPT team.",
  },
  {
    Icon: UserCheck,
    title: "RBAC + SCIM",
    body: "Role-based access with SSO, SCIM provisioning and just-in-time access.",
  },
] as const;

/*
 * Product facts only — no unverifiable outcome claims. Control counts mirror
 * the framework catalogue (54 + 90 + 93).
 */
const IMPACT = [
  {
    count: 1,
    suffix: "",
    label: "Answer Set",
    body: "Answer each question once; it counts toward every framework you run.",
  },
  {
    count: 237,
    suffix: "",
    label: "Controls Mapped",
    body: "DPDP, SEBI CSCRF and ISO 27001 on one shared control set.",
  },
  {
    count: 23,
    suffix: "",
    label: "CCI Parameters",
    body: "SEBI Annexure-K Cyber Capability Index computed from measured values.",
  },
  {
    count: 0,
    suffix: "",
    label: "Missed Deadlines",
    body: "Automated reminders ensure statutory filings are never delayed.",
  },
] as const;

const DNA_POINTS = [
  {
    title: "Enterprise SSO",
    body: "SAML and OIDC support. Connect Okta, Azure AD or Google Workspace instantly.",
  },
  {
    title: "Bank-Grade Encryption",
    body: "AES-256 encryption at rest and TLS 1.3 in transit. Your data is virtually impenetrable.",
  },
  {
    title: "Data Residency",
    body: "Keep your data localised to comply with DPDP and GDPR data sovereignty laws.",
  },
  {
    title: "Zero AI Training",
    body: "We never use your proprietary data to train our foundational models. Period.",
  },
] as const;

export function HomeTrust() {
  return (
    <section className="band-pad" id="trust">
      <div className="wrap">
        <div className="trust">
          <div className="trust__img rv">
            <ShotFrame
              src="/marketing/shot-sebi-workspace.png"
              alt="The GovernanceOps AI evidence and controls workspace"
              url="app.governanceops.ai/sebi"
              sizes="(max-width: 1040px) 100vw, 40vw"
            />
          </div>

          <div>
            <p className="eyebrow rv">Trust &amp; security</p>
            <h2 className="title rv d1">
              Built for the <em>Highest Regulatory Bar</em>
            </h2>
            <p className="lede rv d1">
              Architecture, controls and reporting designed by compliance and
              security professionals. Every control has evidence.
            </p>

            <div className="trust__grid rv d2">
              {TRUST_CELLS.map(({ Icon, title, body }) => (
                <div className="tcell" key={title}>
                  <h4>
                    <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                    {title}
                  </h4>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeImpact() {
  return (
    <section className="band-pad bandsec">
      <div className="wrap">
        <div className="head-center">
          <h2 className="title rv" style={{ maxWidth: "24ch" }}>
            Measurable Impact <em>from Day One</em>
          </h2>
        </div>
        <div className="impact rv d1">
          {IMPACT.map(({ count, suffix, label, body }) => (
            <div className="imp" key={label}>
              <b data-count={count} data-suffix={suffix}>
                {count}
                {suffix}
              </b>
              <strong>{label}</strong>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeDna() {
  return (
    <section className="band-pad">
      <div className="wrap">
        <div className="dna">
          <div>
            <h2 className="title rv">
              Security Is in Our <em>DNA</em>
            </h2>
            <p className="lede rv d1">
              As a governance and compliance platform, we know that our security
              must be flawless. We subject our platform to rigorous penetration
              testing and continuous vulnerability scanning.
            </p>

            <div className="seals rv d1">
              {["VAPT by Dataspace Security", "India data residency"].map(
                (seal) => (
                  <span className="seal" key={seal}>
                    <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                    {seal}
                  </span>
                ),
              )}
            </div>

            <div className="dna__list rv d2">
              {DNA_POINTS.map(({ title, body }) => (
                <div key={title}>
                  <h4>{title}</h4>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="dna__img rv d1">
            <ShotFrame
              src="/marketing/shot-governance.png"
              alt="The governance registers and evidence workspace"
              url="app.governanceops.ai/governance"
              sizes="(max-width: 1040px) 100vw, 50vw"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
