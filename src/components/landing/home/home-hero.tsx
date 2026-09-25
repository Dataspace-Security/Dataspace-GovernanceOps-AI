import Image from "next/image";
import {
  ArrowRight,
  Bot,
  Check,
  CirclePlay,
  FileCheck,
  Import,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "@/i18n/navigation";

const PROOF_POINTS = [
  "Multi-Framework Crosswalk",
  "English & हिन्दी",
  "Audit-Ready Reports",
] as const;

/** The three stages seated on the dashed arc above the hero image. */
const ARC_NODES = [
  {
    key: "remediate",
    title: "Remediate",
    subtitle: "Get AI-driven guidance",
    Icon: Bot,
    tone: "b",
  },
  {
    key: "assess",
    title: "Assess",
    subtitle: "Understand your posture",
    Icon: Import,
    tone: "a",
  },
  {
    key: "report",
    title: "Report",
    subtitle: "Be audit ready",
    Icon: FileCheck,
    tone: "c",
  },
] as const;

export function HomeHero() {
  return (
    <section className="hero">
      <span className="hero__blob hero__blob--a" aria-hidden="true" />
      <span className="hero__blob hero__blob--b" aria-hidden="true" />

      <div className="wrap hero__in">
        <div className="hero__head">
          <p
            className="brandline an"
            style={{ "--d": ".05s" } as React.CSSProperties}
          >
            <ShieldCheck size={22} strokeWidth={2.1} aria-hidden="true" />
            Dataspace <span>GovernanceOps AI</span>
          </p>

          <span
            className="badge an"
            style={{ "--d": ".12s" } as React.CSSProperties}
          >
            <Sparkles size={14} aria-hidden="true" />
            AI-Powered Multi-Framework GRC
          </span>

          <h1
            className="hero__h an"
            style={{ "--d": ".2s" } as React.CSSProperties}
          >
            Governance. Compliance. <em>AI.</em>
          </h1>

          <p
            className="hero__lede an"
            style={{ "--d": ".32s" } as React.CSSProperties}
          >
            One platform to manage DPDP, SEBI and enterprise governance —
            assess, remediate and report from a single answer set, with an AI
            consultant and audit-ready reports.
          </p>

          <div
            className="hero__cta an"
            style={{ "--d": ".44s" } as React.CSSProperties}
          >
            <Link className="btn btn--primary" href="/signup">
              Start Assessment
              <ArrowRight
                className="arrow"
                size={16}
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
            <Link className="btn btn--outline" href="/contact">
              <CirclePlay size={15} aria-hidden="true" />
              Book Demo
            </Link>
          </div>

          <div
            className="hero__proof an"
            style={{ "--d": ".56s" } as React.CSSProperties}
          >
            {PROOF_POINTS.map((point) => (
              <span className="proof" key={point}>
                <Check size={15} strokeWidth={2.6} aria-hidden="true" />
                {point}
              </span>
            ))}
          </div>
        </div>

        <div className="stage">
          <div
            className="hero__person an an--zoom"
            style={{ "--d": ".45s" } as React.CSSProperties}
          >
            <Image
              src="/marketing/hero-consultant.png"
              alt="A compliance consultant working at a laptop"
              width={1200}
              height={800}
              priority
              sizes="(max-width: 1100px) 100vw, 55vw"
            />
          </div>

          <div className="arc">
            <svg
              className="arc__svg"
              viewBox="0 0 440 200"
              fill="none"
              aria-hidden="true"
            >
              <path className="arc__path" d="M44 132 Q220 -44 396 132" />
            </svg>

            {ARC_NODES.map(({ key, title, subtitle, Icon, tone }) => (
              <div className={`arcnode arcnode--${key}`} key={key}>
                <span
                  className={`arcnode__ico arcnode__ico--${tone}`}
                  aria-hidden="true"
                >
                  <Icon size={26} strokeWidth={1.9} />
                </span>
                <b className="arcnode__t">{title}</b>
                <span className="arcnode__s">{subtitle}</span>
              </div>
            ))}
          </div>

          <div className="fcard fcard--ai">
            <div className="fcard__inner">
              <Sparkles className="spark" size={21} aria-hidden="true" />
              <span>
                <b>AI That Understands</b>
                <span>regulations, so you don&apos;t have to.</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
