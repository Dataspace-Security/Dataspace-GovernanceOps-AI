"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const STEP_COLORS = {
  green: {
    glow: "bg-success",
    text: "text-success",
    bg: "from-success/20 to-success/5",
    ring: "ring-success/30",
    shadow: "shadow-success/10",
    pill: "bg-success/10",
  },
  amber: {
    glow: "bg-warning",
    text: "text-warning",
    bg: "from-warning/20 to-warning/5",
    ring: "ring-warning/30",
    shadow: "shadow-warning/10",
    pill: "bg-warning/10",
  },
  blue: {
    glow: "bg-primary",
    text: "text-primary",
    bg: "from-primary/20 to-primary/5",
    ring: "ring-primary/30",
    shadow: "shadow-primary/10",
    pill: "bg-primary/10",
  },
} as const;

type StepColor = keyof typeof STEP_COLORS;

type Step = {
  label: string;
  color: StepColor;
  num: number;
  description: string;
};

function StepCard({ label, color, num, description }: Step) {
  const c = STEP_COLORS[color];

  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex w-full max-w-sm flex-col items-center text-center"
    >
      {/* Pulsing glow behind number */}
      <motion.div
        className={cn(
          "pointer-events-none absolute -top-4 left-1/2 h-24 w-24 -translate-x-1/2 rounded-full blur-2xl",
          c.glow,
        )}
        animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Number badge */}
      <motion.div
        whileHover={{ scale: 1.1, rotate: 5 }}
        transition={{ type: "spring", stiffness: 300, damping: 15 }}
        className={cn(
          "relative z-10 grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br text-3xl font-extrabold shadow-xl ring-1",
          c.bg,
          c.text,
          c.ring,
          c.shadow,
        )}
      >
        <div
          className={cn(
            "absolute inset-0 -z-10 rounded-2xl backdrop-blur-md",
            c.pill,
          )}
        />
        <span className="relative z-10">{num}</span>
      </motion.div>

      {/* Card */}
      <motion.div
        whileHover={{ y: -6, scale: 1.02 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="border-border/50 bg-card/30 group-hover:bg-card/50 mt-8 w-full rounded-2xl border p-6 shadow-sm backdrop-blur-sm transition-colors duration-300"
      >
        <h3 className={cn("text-lg font-bold tracking-tight", c.text)}>
          {label}
        </h3>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          {description}
        </p>
      </motion.div>
    </motion.div>
  );
}

const defaultSteps: Step[] = [
  {
    label: "Assess",
    color: "green",
    num: 1,
    description: "Structured controls across every framework",
  },
  {
    label: "Remediate",
    color: "amber",
    num: 2,
    description: "AI-guided roadmaps and action plans",
  },
  {
    label: "Report",
    color: "blue",
    num: 3,
    description: "Board, auditor and regulator packs",
  },
];

function Connector() {
  return (
    <>
      {/* Desktop: horizontal connector */}
      <div className="-mt-16 hidden items-center justify-center self-center px-2 lg:flex">
        <motion.div
          className="from-primary/30 via-primary to-primary/30 h-0.5 w-12 origin-left rounded-full bg-gradient-to-r"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-primary"
        >
          <ArrowRight className="h-6 w-6" />
        </motion.div>
      </div>
      {/* Mobile: vertical connector */}
      <div className="my-4 flex items-center justify-center lg:hidden">
        <motion.div
          className="from-primary/30 via-primary to-primary/30 h-12 w-0.5 origin-top rounded-full bg-gradient-to-b"
          initial={{ scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        />
      </div>
    </>
  );
}

type HowItWorksProps = {
  steps?: Step[];
};

export function HowItWorks({ steps }: HowItWorksProps) {
  const items = steps ?? defaultSteps;

  return (
    <section className="bg-surface-muted/30 relative overflow-hidden">
      <div className="layout-container py-24 sm:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-primary border-primary/20 bg-primary/5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold tracking-widest uppercase">
            From start to audit-ready
          </span>
          <h2 className="from-foreground to-foreground/70 mt-6 bg-gradient-to-br bg-clip-text pb-2 text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl lg:text-6xl">
            How it works
          </h2>
          <p className="text-muted-foreground mt-6 text-lg leading-relaxed">
            A simple three-stage process that turns fragmented controls into a
            single source of truth your auditors, board and regulators can
            trust.
          </p>
        </div>

        <div className="mx-auto mt-20 flex max-w-5xl flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-2">
          {items.map((step, i) => (
            <React.Fragment key={step.num}>
              <div className="flex w-full justify-center lg:w-auto">
                <StepCard {...step} />
              </div>
              {i < items.length - 1 && <Connector />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
