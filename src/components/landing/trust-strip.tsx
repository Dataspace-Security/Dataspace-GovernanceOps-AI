"use client";

export function TrustStrip() {
  const logos = [
    "Fintech India",
    "Healthcare",
    "Manufacturing",
    "SaaS",
    "Consulting",
    "BFSI",
    "Insurance",
    "EdTech",
  ];
  return (
    <div className="border-border border-t border-b bg-surface-muted/50 backdrop-blur-sm">
      <div className="layout-container flex flex-wrap items-center justify-center gap-x-12 gap-y-4 py-6">
        <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
          Trusted by teams at
        </p>
        {logos.map((l) => (
          <span
            key={l}
            className="text-text-tertiary hover:text-foreground text-sm font-semibold tracking-tight transition-colors"
          >
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
