import Image from "next/image";
import {
  ArrowRight,
  Check,
  CirclePlay,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { HeroOrbit, type OrbitFramework } from "./hero-orbit";

const PROOF_POINTS = [
  "Multi-Framework Crosswalk",
  "English & हिन्दी",
  "Audit-Ready Reports",
] as const;

const controlsOf = (key: string) =>
  FRAMEWORK_PRODUCTS.find((p) => p.key === key)?.controls ?? 0;

/** Live framework suites shown around the readiness hub (demo scores). */
const ORBIT: OrbitFramework[] = [
  {
    key: "dpdp",
    name: "DPDP Act 2023",
    meta: `${controlsOf("dpdp")} controls · live`,
    score: 86,
  },
  {
    key: "sebi_cscrf",
    name: "SEBI CSCRF",
    meta: `${controlsOf("sebi_cscrf")} controls · live`,
    score: 74,
  },
  {
    key: "iso_27001",
    name: "ISO 27001:2022",
    meta: `${controlsOf("iso_27001")} Annex A · live`,
    score: 81,
  },
];

export function HomeHero() {
  return (
    <section className="hero" aria-labelledby="home-h1">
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
            id="home-h1"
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

          <p
            className="hv-rotline an"
            style={{ "--d": ".38s" } as React.CSSProperties}
          >
            <span className="hv-live" aria-hidden="true" />
            Be audit-ready for
            <span className="hv-rot" aria-hidden="true">
              <span style={{ color: "var(--dp)" }}>DPDP Act 2023</span>
              <span style={{ color: "var(--sei)" }}>SEBI CSCRF</span>
              <span style={{ color: "var(--isi)" }}>ISO/IEC 27001:2022</span>
            </span>
            <span className="sr-only">
              DPDP Act 2023, SEBI CSCRF and ISO/IEC 27001:2022
            </span>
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

          <div
            className="hv-maker an"
            style={{ "--d": ".64s" } as React.CSSProperties}
          >
            <small>A product of</small>
            <Image
              className="brand-logo-light"
              src="/dss-logo-black.png"
              alt="Dataspace Security"
              width={89}
              height={26}
            />
            <Image
              className="brand-logo-dark"
              src="/dss-logo-white.png"
              alt=""
              aria-hidden
              width={89}
              height={26}
            />
          </div>
        </div>

        <HeroOrbit frameworks={ORBIT} unified={82} />
      </div>
    </section>
  );
}
