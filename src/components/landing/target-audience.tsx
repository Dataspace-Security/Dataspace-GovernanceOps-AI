"use client";

import { ShieldAlert, BookOpen, Fingerprint } from "lucide-react";
import { Reveal } from "./hooks";

export function TargetAudience() {
  const audiences = [
    {
      title: "For CISOs",
      icon: ShieldAlert,
      description: "Gain real-time visibility into your security posture. Map controls to threats and instantly generate board-ready risk reports without chasing evidence.",
      features: ["Continuous Monitoring", "Risk Dashboards", "Automated Workflows"]
    },
    {
      title: "For Data Protection Officers",
      icon: Fingerprint,
      description: "Operationalize DPDP, GDPR, and privacy frameworks. Automate consent tracking, data mapping, and incident response from a single command center.",
      features: ["RoPA Automation", "DPIA Templates", "Consent Management"]
    },
    {
      title: "For Compliance Teams",
      icon: BookOpen,
      description: "Stop living in spreadsheets. Pre-mapped controls across 15+ frameworks mean you only collect evidence once to satisfy multiple audits.",
      features: ["Cross-mapping", "Evidence Vault", "Auditor Portals"]
    }
  ];

  return (
    <section className="py-20 sm:py-28 relative overflow-hidden bg-background">
      <div className="layout-container relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">
              Built for the modern <span className="text-primary">security team</span>
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="mt-4 text-lg text-muted-foreground">
              GovernanceOps AI is designed to break down silos between security, privacy, and compliance teams.
            </p>
          </Reveal>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {audiences.map((audience, idx) => {
            const Icon = audience.icon;
            return (
              <Reveal key={idx} delay={idx * 150}>
                <div className="h-full rounded-3xl border border-border bg-card p-8 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 hover:border-primary/20">
                  <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
                    <Icon className="h-7 w-7 text-primary" />
                  </div>
                  <h3 className="text-2xl font-bold mb-4">{audience.title}</h3>
                  <p className="text-muted-foreground leading-relaxed mb-8">
                    {audience.description}
                  </p>
                  <ul className="space-y-3">
                    {audience.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-center gap-3 text-sm font-semibold">
                        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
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
