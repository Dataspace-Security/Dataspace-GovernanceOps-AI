"use client";

import { motion } from "framer-motion";
import { Cloud, Server, Database, Lock, Shield, Cpu, Network, Briefcase } from "lucide-react";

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
    <section className="py-12 sm:py-16 border-y border-border/50 bg-surface-muted/30 overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 text-center mb-8">
        <p className="text-sm font-semibold tracking-wider text-muted-foreground uppercase">
          Seamlessly integrates with your existing tech stack
        </p>
      </div>
      
      <div className="relative flex max-w-[100vw] overflow-hidden">
        {/* Left/Right fading edges */}
        <div className="absolute left-0 top-0 z-10 h-full w-20 bg-gradient-to-r from-background to-transparent pointer-events-none" />
        <div className="absolute right-0 top-0 z-10 h-full w-20 bg-gradient-to-l from-background to-transparent pointer-events-none" />
        
        <motion.div
          className="flex whitespace-nowrap gap-4 sm:gap-8 pl-4 sm:pl-8"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 25, ease: "linear", repeat: Infinity }}
        >
          {/* Double the array to create a perfect infinite loop effect */}
          {[...integrations, ...integrations].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-full border border-border bg-card px-5 sm:px-6 py-2.5 sm:py-3 shadow-sm"
              >
                <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                <span className="text-xs sm:text-sm font-semibold">{item.name}</span>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
