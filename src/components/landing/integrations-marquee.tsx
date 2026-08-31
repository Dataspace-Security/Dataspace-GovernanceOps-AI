"use client";

import { motion } from "framer-motion";
import {
  Cloud,
  Server,
  Database,
  Lock,
  Shield,
  Cpu,
  Network,
  Briefcase,
} from "lucide-react";

export function IntegrationsMarquee() {
  const integrations = [
    { name: "AWS", icon: Cloud },
    { name: "Microsoft Azure", icon: Server },
    { name: "Google Cloud", icon: Database },
    { name: "Okta", icon: Lock },
    { name: "Jira", icon: Briefcase },
    { name: "Slack", icon: Network },
    { name: "GitHub", icon: Cpu },
    { name: "CrowdStrike", icon: Shield },
  ];

  return (
    <section className="border-border/50 bg-surface-muted/30 overflow-hidden border-y py-12 sm:py-16">
      <div className="mx-auto mb-8 max-w-7xl px-4 text-center">
        <p className="text-muted-foreground text-sm font-semibold tracking-wider uppercase">
          Seamlessly integrates with your existing tech stack
        </p>
      </div>

      <div className="relative flex max-w-[100vw] overflow-hidden">
        {/* Left/Right fading edges */}
        <div className="from-background pointer-events-none absolute top-0 left-0 z-10 h-full w-20 bg-gradient-to-r to-transparent" />
        <div className="from-background pointer-events-none absolute top-0 right-0 z-10 h-full w-20 bg-gradient-to-l to-transparent" />

        <motion.div
          className="flex gap-4 pl-4 whitespace-nowrap sm:gap-8 sm:pl-8"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 25, ease: "linear", repeat: Infinity }}
        >
          {/* Double the array to create a perfect infinite loop effect */}
          {[...integrations, ...integrations].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="border-border bg-card flex items-center gap-3 rounded-full border px-5 py-2.5 shadow-sm sm:px-6 sm:py-3"
              >
                <Icon className="text-primary h-4 w-4 sm:h-5 sm:w-5" />
                <span className="text-xs font-semibold sm:text-sm">
                  {item.name}
                </span>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
