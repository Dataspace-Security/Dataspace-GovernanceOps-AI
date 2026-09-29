import Image from "next/image";
import { Bot, FileText, Import, Share2 } from "lucide-react";

const CAPABILITIES = [
  {
    Icon: Import,
    title: "Multi-Framework Assessments",
    body: "Assess DPDP, SEBI and ISO 27001 with structured controls, evidence and prioritised remediation.",
  },
  {
    Icon: Bot,
    title: "AI Compliance Consultant",
    body: "Guided interviews, remediation roadmaps and a grounded DPO copilot.",
  },
  {
    Icon: FileText,
    title: "Audit-Ready Reports",
    body: "Executive, detailed and management reports in PDF and Excel, on demand.",
  },
  {
    Icon: Share2,
    title: "Governance & Risk",
    body: "RoPA, data-flow mapping, vendor risk and continuous monitoring in one place.",
  },
] as const;

const STEPS = [
  {
    title: "Assess",
    body: "Structured controls across every framework",
    image: "/marketing/step-assess.jpg",
    alt: "A team working through a compliance assessment together",
  },
  {
    title: "Remediate",
    body: "AI-guided roadmaps and action plans",
    image: "/marketing/step-remediate.jpg",
    alt: "A team planning remediation work at a whiteboard",
  },
  {
    title: "Report",
    body: "Board, auditor and regulator packs",
    image: "/marketing/step-report.jpg",
    alt: "An open-plan office with people working at desks",
  },
] as const;

export function HomeCapabilities() {
  return (
    <section className="band-pad" id="platform">
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">Platform capabilities</p>
          <h2 className="title rv d1">
            Everything You Need to <em>Stay Compliant</em>
          </h2>
          <p className="lede rv d2">
            Every tool your team needs to build, run and sustain a compliance
            programme — from first assessment to board-ready reports.
          </p>
        </div>

        <div className="caps rv">
          {CAPABILITIES.map(({ Icon, title, body }) => (
            <article className="cap" key={title}>
              <span className="cap__ico">
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeHowItWorks() {
  return (
    <section className="band-pad soft">
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">From start to audit-ready</p>
          <h2 className="title rv d1">How It Works</h2>
          <p className="lede rv d2">
            A simple three-stage process that turns fragmented controls into a
            single source of truth your auditors, board and regulators can
            trust.
          </p>
        </div>

        <div className="flow">
          {STEPS.map(({ title, body, image, alt }, index) => (
            <article
              className={`step rv${index ? ` d${index}` : ""}`}
              key={title}
            >
              <div className="ph">
                <span>{index + 1}</span>
                <Image
                  src={image}
                  alt={alt}
                  width={1200}
                  height={800}
                  sizes="(max-width: 900px) 100vw, 33vw"
                />
              </div>
              <div className="step__body">
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
