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

export function PlatformFeatures({
  eyebrow,
  title,
  subtitle,
  features,
}: BentoGridProps) {
  return (
    <section
      className="layout-container relative py-16 sm:py-20 md:py-24"
      id="features"
    >
      {/* Background ambient glow */}
      <div className="bg-primary/10 pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[200px] w-full max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-full blur-[80px] sm:h-[300px] sm:blur-[100px] md:h-[400px] md:blur-[120px]" />

      <Reveal>
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-primary border-primary/20 bg-primary/5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold tracking-widest uppercase sm:text-xs">
            {eyebrow}
          </span>
          <h2 className="from-foreground to-foreground/60 mt-4 bg-gradient-to-br bg-clip-text pb-2 text-3xl font-extrabold tracking-tight text-transparent sm:mt-6 sm:text-4xl md:text-5xl lg:text-6xl">
            {title}
          </h2>
          <p className="text-muted-foreground mt-3 text-base leading-relaxed sm:mt-5 sm:text-lg">
            {subtitle}
          </p>
        </div>
      </Reveal>

      {/* 1 col mobile, 2 col tablet, 4 col desktop */}
      <div className="mt-12 grid grid-cols-1 gap-4 sm:mt-16 sm:grid-cols-2 sm:gap-5 md:mt-20 md:gap-6 lg:grid-cols-4">
        {features.map((f, i) => {
          const Icon = f.icon;
          const spanClass =
            i === 0 || i === 3
              ? "sm:col-span-2 lg:col-span-2"
              : "sm:col-span-2 lg:col-span-2";
          return (
            <Reveal key={f.title} delay={100 * (i + 1)} className={spanClass}>
              <motion.div
                className="group relative h-full"
                whileHover={{ y: -8, scale: 1.02 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                {/* Gradient glow border */}
                <motion.div
                  className="from-primary via-accent pointer-events-none absolute -inset-0.5 rounded-2xl bg-gradient-to-br to-transparent blur-md sm:rounded-3xl"
                  initial={{ opacity: 0 }}
                  whileHover={{ opacity: 0.3 }}
                  transition={{ duration: 0.5 }}
                />

                <div className="border-border/50 bg-card/40 group-hover:bg-card/60 relative flex h-full flex-col overflow-hidden rounded-2xl border p-6 shadow-sm backdrop-blur-xl transition-colors duration-300 sm:rounded-3xl sm:p-8">
                  <motion.div
                    className="bg-primary/5 pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full blur-xl sm:h-32 sm:w-32 sm:blur-2xl"
                    whileHover={{ scale: 2.5, opacity: 0.3 }}
                    transition={{ duration: 0.6 }}
                  />
                  <span className="from-primary/20 to-primary/5 text-primary border-primary/10 grid h-12 w-12 place-items-center rounded-xl border bg-gradient-to-br shadow-inner sm:h-14 sm:w-14 sm:rounded-2xl">
                    <Icon className="h-6 w-6 sm:h-7 sm:w-7" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight sm:mt-6 sm:text-xl">
                    {f.title}
                  </h3>
                  <p className="text-muted-foreground mt-2 flex-1 text-sm leading-relaxed sm:mt-3">
                    {f.body}
                  </p>
                </div>
              </motion.div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
