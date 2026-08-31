"use client";

import { LockKeyhole, ServerCrash, Key, ShieldCheck } from "lucide-react";
import { Reveal } from "./hooks";

export function SecurityPosture() {
  const securityFeatures = [
    {
      title: "Enterprise SSO",
      icon: Key,
      description:
        "SAML and OIDC support. Connect Okta, Azure AD, or Google Workspace instantly.",
    },
    {
      title: "Bank-grade Encryption",
      icon: LockKeyhole,
      description:
        "AES-256 encryption at rest and TLS 1.3 in transit. Your data is virtually impenetrable.",
    },
    {
      title: "Data Residency",
      icon: ServerCrash,
      description:
        "Keep your data localized to comply with DPDP and GDPR data sovereignty laws.",
    },
    {
      title: "Zero AI Training",
      icon: ShieldCheck,
      description:
        "We never use your proprietary data to train our foundational models. Period.",
    },
  ];

  return (
    <section className="bg-background relative overflow-hidden py-20 sm:py-28">
      <div className="layout-container relative z-10">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Reveal>
              <h2 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                Security is in our DNA
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <p className="text-muted-foreground mb-8 text-lg leading-relaxed">
                As a governance and compliance platform, we know that our
                security must be flawless. We subject our platform to rigorous
                third-party penetration testing and continuous vulnerability
                scanning.
              </p>
            </Reveal>
            <Reveal delay={200}>
              <div className="flex gap-4">
                {/* Simulated Badges */}
                <div className="border-border bg-card flex h-16 items-center justify-center rounded-lg border px-6 text-sm font-bold shadow-sm">
                  SOC 2 Type II
                </div>
                <div className="border-border bg-card flex h-16 items-center justify-center rounded-lg border px-6 text-sm font-bold shadow-sm">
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
                  <div className="bg-card border-border rounded-2xl border p-6 shadow-sm">
                    <Icon className="text-primary mb-4 h-6 w-6" />
                    <h3 className="mb-2 font-bold">{feature.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">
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
