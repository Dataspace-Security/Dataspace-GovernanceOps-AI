"use client";

import { LockKeyhole, ServerCrash, Key, ShieldCheck } from "lucide-react";
import { Reveal } from "./hooks";

export function SecurityPosture() {
  const securityFeatures = [
    {
      title: "Enterprise SSO",
      icon: Key,
      description: "SAML and OIDC support. Connect Okta, Azure AD, or Google Workspace instantly."
    },
    {
      title: "Bank-grade Encryption",
      icon: LockKeyhole,
      description: "AES-256 encryption at rest and TLS 1.3 in transit. Your data is virtually impenetrable."
    },
    {
      title: "Data Residency",
      icon: ServerCrash,
      description: "Keep your data localized to comply with DPDP and GDPR data sovereignty laws."
    },
    {
      title: "Zero AI Training",
      icon: ShieldCheck,
      description: "We never use your proprietary data to train our foundational models. Period."
    }
  ];

  return (
    <section className="py-20 sm:py-28 relative overflow-hidden bg-background">
      <div className="layout-container relative z-10">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <div>
            <Reveal>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-6">
                Security is in our DNA
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <p className="text-lg text-muted-foreground leading-relaxed mb-8">
                As a governance and compliance platform, we know that our security must be flawless. We subject our platform to rigorous third-party penetration testing and continuous vulnerability scanning.
              </p>
            </Reveal>
            <Reveal delay={200}>
              <div className="flex gap-4">
                {/* Simulated Badges */}
                <div className="flex items-center justify-center h-16 px-6 rounded-lg border border-border bg-card shadow-sm font-bold text-sm">
                  SOC 2 Type II
                </div>
                <div className="flex items-center justify-center h-16 px-6 rounded-lg border border-border bg-card shadow-sm font-bold text-sm">
                  ISO 27001
                </div>
              </div>
            </Reveal>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {securityFeatures.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <Reveal key={idx} delay={idx * 150}>
                  <div className="p-6 rounded-2xl bg-card border border-border shadow-sm">
                    <Icon className="h-6 w-6 text-primary mb-4" />
                    <h3 className="font-bold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
