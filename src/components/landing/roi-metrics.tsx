"use client";

import { Reveal } from "./hooks";

export function RoiMetrics() {
  const metrics = [
    {
      value: "400+",
      label: "Hours Saved",
      description: "Average hours saved per audit cycle by eliminating manual evidence collection."
    },
    {
      value: "99%",
      label: "Audit Success",
      description: "First-time pass rate for ISO 27001, SOC 2, and DPDP assessments."
    },
    {
      value: "10x",
      label: "Faster ROI",
      description: "Faster implementation time compared to legacy GRC platforms."
    },
    {
      value: "0",
      label: "Missed Deadlines",
      description: "Automated reminders ensure statutory filings are never delayed."
    }
  ];

  return (
    <section className="py-20 sm:py-28 relative overflow-hidden bg-primary/5 border-y border-border/50">
      <div className="layout-container relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Measurable impact from day one
            </h2>
          </Reveal>
        </div>

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric, idx) => (
            <Reveal key={idx} delay={idx * 150}>
              <div className="text-center">
                <div className="text-5xl sm:text-6xl font-extrabold text-primary mb-4 drop-shadow-sm">
                  {metric.value}
                </div>
                <h3 className="text-xl font-bold mb-2">{metric.label}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed px-4">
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
