"use client";

import { ShieldAlert, BookOpen, Fingerprint } from "lucide-react";
import { Reveal } from "./hooks";

export function TargetAudience() {
  const audiences = [
    {
      title: "For CISOs",
      icon: ShieldAlert,
      description:
        "Gain real-time visibility into your security posture. Map controls to threats and instantly generate board-ready risk reports without chasing evidence.",
      features: [
        "Continuous Monitoring",
        "Risk Dashboards",
        "Automated Workflows",
      ],
    },
    {
      title: "For Data Protection Officers",
      icon: Fingerprint,
      description:
        "Operationalize DPDP, GDPR, and privacy frameworks. Automate consent tracking, data mapping, and incident response from a single command center.",
      features: ["RoPA Automation", "DPIA Templates", "Consent Management"],
    },
    {
      title: "For Compliance Teams",
      icon: BookOpen,
      description:
        "Stop living in spreadsheets. Pre-mapped controls across 15+ frameworks mean you only collect evidence once to satisfy multiple audits.",
      features: ["Cross-mapping", "Evidence Vault", "Auditor Portals"],
    },
  ];

  return (
    <section className="bg-background relative overflow-hidden py-20 sm:py-28">
      <div className="layout-container relative z-10">
        <div className="mx-auto mb-16 max-w-3xl text-center sm:mb-20">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
              Built for the modern{" "}
              <span className="text-primary">security team</span>
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="text-muted-foreground mt-4 text-lg">
              GovernanceOps AI is designed to break down silos between security,
              privacy, and compliance teams.
            </p>
          </Reveal>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {audiences.map((audience, idx) => {
            const Icon = audience.icon;
            return (
              <Reveal key={idx} delay={idx * 150}>
                <div className="border-border bg-card hover:border-primary/20 h-full rounded-3xl border p-8 shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl">
                  <div className="bg-primary/10 mb-6 flex h-14 w-14 items-center justify-center rounded-2xl">
                    <Icon className="text-primary h-7 w-7" />
                  </div>
                  <h3 className="mb-4 text-2xl font-bold">{audience.title}</h3>
                  <p className="text-muted-foreground mb-8 leading-relaxed">
                    {audience.description}
                  </p>
                  <ul className="space-y-3">
                    {audience.features.map((feature, fIdx) => (
                      <li
                        key={fIdx}
                        className="flex items-center gap-3 text-sm font-semibold"
                      >
                        <div className="bg-primary h-1.5 w-1.5 rounded-full" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
