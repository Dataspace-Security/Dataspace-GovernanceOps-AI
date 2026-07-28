"use client";

import { motion } from "framer-motion";
import { Reveal } from "./hooks";

type BentoGridProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  features: {
    icon: React.ElementType;
    title: string;
    body: string;
    className?: string;
  }[];
};

const easeOut: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function PlatformFeatures({ eyebrow, title, subtitle, features }: BentoGridProps) {
  return (
    <section className="layout-container py-16 sm:py-20 md:py-24 relative" id="features">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl h-[200px] sm:h-[300px] md:h-[400px] bg-primary/10 blur-[80px] sm:blur-[100px] md:blur-[120px] rounded-full pointer-events-none -z-10" />

      <Reveal>
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-primary inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] sm:text-xs font-bold tracking-widest uppercase">
            {eyebrow}
          </span>
          <h2 className="mt-4 sm:mt-6 text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight bg-gradient-to-br from-foreground to-foreground/60 bg-clip-text text-transparent pb-2">
            {title}
          </h2>
          <p className="text-muted-foreground mt-3 sm:mt-5 text-base sm:text-lg leading-relaxed">{subtitle}</p>
        </div>
      </Reveal>

      {/* 1 col mobile, 2 col tablet, 4 col desktop */}
      <div className="mt-12 sm:mt-16 md:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 md:gap-6">
        {features.map((f, i) => {
          const Icon = f.icon;
          const spanClass = (i === 0 || i === 3) ? "sm:col-span-2 lg:col-span-2" : "sm:col-span-2 lg:col-span-2";
          return (
            <Reveal key={f.title} delay={100 * (i + 1)} className={spanClass}>
              <motion.div
                className="group relative h-full"
                whileHover={{ y: -8, scale: 1.02 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                {/* Gradient glow border */}
                <motion.div
                  className="absolute -inset-0.5 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-primary via-accent to-transparent blur-md pointer-events-none"
                  initial={{ opacity: 0 }}
                  whileHover={{ opacity: 0.3 }}
                  transition={{ duration: 0.5 }}
                />

                <div className="relative flex h-full flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl p-6 sm:p-8 shadow-sm transition-colors duration-300 group-hover:bg-card/60">
                  <motion.div
                    className="absolute -right-8 -top-8 h-24 w-24 sm:h-32 sm:w-32 rounded-full bg-primary/5 blur-xl sm:blur-2xl pointer-events-none"
                    whileHover={{ scale: 2.5, opacity: 0.3 }}
                    transition={{ duration: 0.6 }}
                  />
                  <span className="bg-gradient-to-br from-primary/20 to-primary/5 text-primary grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-xl sm:rounded-2xl border border-primary/10 shadow-inner">
                    <Icon className="h-6 w-6 sm:h-7 sm:w-7" />
                  </span>
                  <h3 className="mt-4 sm:mt-6 text-lg sm:text-xl font-bold tracking-tight">{f.title}</h3>
                  <p className="text-muted-foreground mt-2 sm:mt-3 flex-1 text-sm leading-relaxed">{f.body}</p>
                </div>
              </motion.div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
