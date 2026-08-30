"use client";

import { Reveal } from "./hooks";

export function RoiMetrics() {
  const metrics = [
    {
      value: "400+",
      label: "Hours Saved",
      description:
        "Average hours saved per audit cycle by eliminating manual evidence collection.",
    },
    {
      value: "99%",
      label: "Audit Success",
      description:
        "First-time pass rate for ISO 27001, SOC 2, and DPDP assessments.",
    },
    {
      value: "10x",
      label: "Faster ROI",
      description:
        "Faster implementation time compared to legacy GRC platforms.",
    },
    {
      value: "0",
      label: "Missed Deadlines",
      description:
        "Automated reminders ensure statutory filings are never delayed.",
    },
  ];

  return (
    <section className="bg-primary/5 border-border/50 relative overflow-hidden border-y py-20 sm:py-28">
      <div className="layout-container relative z-10">
        <div className="mx-auto mb-16 max-w-3xl text-center sm:mb-20">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Measurable impact from day one
            </h2>
          </Reveal>
        </div>

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric, idx) => (
            <Reveal key={idx} delay={idx * 150}>
              <div className="text-center">
                <div className="text-primary mb-4 text-5xl font-extrabold drop-shadow-sm sm:text-6xl">
                  {metric.value}
                </div>
                <h3 className="mb-2 text-xl font-bold">{metric.label}</h3>
                <p className="text-muted-foreground px-4 text-sm leading-relaxed">
                  {metric.description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
