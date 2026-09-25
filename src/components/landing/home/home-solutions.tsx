import { GitBranch, ShieldCheck, UserRound } from "lucide-react";
import { ShotFrame } from "./shot-frame";

const ROLES = [
  {
    Icon: ShieldCheck,
    title: "For CISOs",
    body: "Gain real-time visibility into your security posture. Map controls to threats and instantly generate board-ready risk reports without chasing evidence.",
    tags: ["Continuous Monitoring", "Risk Dashboards", "Automated Workflows"],
    image: "/marketing/shot-dpdp-dashboard.png",
    alt: "The GovernanceOps AI readiness dashboard",
    url: "app.governanceops.ai/dashboard",
  },
  {
    Icon: UserRound,
    title: "For Data Protection Officers",
    body: "Operationalise DPDP, GDPR and privacy frameworks. Automate consent tracking, data mapping and incident response from a single command center.",
    tags: ["RoPA Automation", "DPIA Templates", "Consent Management"],
    image: "/marketing/shot-governance.png",
    alt: "The governance registers workspace",
    url: "app.governanceops.ai/governance",
  },
  {
    Icon: GitBranch,
    title: "For Compliance Teams",
    body: "Stop living in spreadsheets. Pre-mapped controls across 15+ frameworks mean you only collect evidence once to satisfy multiple audits.",
    tags: ["Cross-Mapping", "Evidence Vault", "Auditor Portals"],
    image: "/marketing/shot-sebi-workspace.png",
    alt: "The SEBI CSCRF workspace",
    url: "app.governanceops.ai/sebi",
  },
] as const;

export function HomeSolutions() {
  return (
    <section className="band-pad" id="solutions">
      <div className="wrap">
        <div className="head-center">
          <h2 className="title rv">
            Built for the Modern <em>Security Team</em>
          </h2>
          <p className="lede rv d1">
            GovernanceOps AI is designed to break down silos between security,
            privacy and compliance teams.
          </p>
        </div>

        <div className="roles">
          {ROLES.map(({ Icon, title, body, tags, image, alt, url }, index) => (
            <article
              className={`role rv${index ? ` d${index}` : ""}`}
              key={title}
            >
              <ShotFrame
                src={image}
                alt={alt}
                url={url}
                sizes="(max-width: 900px) 100vw, 33vw"
              />
              <div className="role__body">
                <span className="role__ico">
                  <Icon size={19} strokeWidth={2} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
                <div className="mini">
                  {tags.map((tag) => (
                    <span className="tagline" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
